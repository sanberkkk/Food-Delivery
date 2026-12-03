import random

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.menu import solve
from app.models import DishIn, MenuConstraints, SolveRequest, UserIn

ALG = ["gluten", "sut", "yumurta", "fistik", "kabuklu_yemis", "susam", "balik", "kabuklu_deniz"]


def dishes():
    return [
        DishIn(id="kuru-fasulye", allergens=[]),
        DishIn(id="mercimek", allergens=[]),
        DishIn(id="imam-bayildi", allergens=[]),
        DishIn(id="manti", allergens=["gluten", "sut", "yumurta"]),
        DishIn(id="firin-makarna", allergens=["gluten", "sut", "yumurta"]),
        DishIn(id="tavuk-sote", allergens=[]),
        DishIn(id="icli-kofte", allergens=["gluten", "kabuklu_yemis"]),
        DishIn(id="cilbir", allergens=["sut", "yumurta"]),
        DishIn(id="turlu", allergens=[]),
        DishIn(id="bulgur", allergens=["gluten"]),
    ]


def users(n, seed=1):
    rng = random.Random(seed)
    out = []
    ids = [d.id for d in dishes()]
    for i in range(n):
        alg = []
        r = rng.random()
        if r > 0.8:
            alg.append("sut")
        if r > 0.9:
            alg.append("gluten")
        out.append(UserIn(ref=f"u{i}", allergies=alg, severe=rng.random() > 0.7 and bool(alg),
                          scores={d: rng.randint(1, 5) * 10 for d in ids if rng.random() > 0.3}))
    return out


def req(n=60, seed=1, **kw):
    c = kw.pop("constraints", MenuConstraints(maxDailyDishes=4, maxWeekMenu=8, minBatch=3, dailyCapacity=200, varietyPenalty=40))
    return SolveRequest(hubId="hub-test", dishes=dishes(), users=users(n, seed), constraints=c,
                        timeLimitSec=kw.pop("timeLimitSec", 5), workers=2, **kw)


def check_safety(r, request):
    by_ref = {u.ref: u for u in request.users}
    dish_alg = {d.id: set(d.allergens) for d in request.dishes}
    for a in r.assignments:
        assert not (dish_alg[a.dishId] & set(by_ref[a.ref].allergies)), a


def test_everyone_fed_every_day_and_safe():
    r_in = req(60)
    r = solve(r_in)
    assert r.validation.ok, r.validation.violations
    check_safety(r, r_in)
    fed = {(a.ref, a.day) for a in r.assignments}
    assignable = {u.ref for u in r_in.users} - {x.ref for x in r.unassignable}
    assert fed == {(ref, t) for ref in assignable for t in range(5)}


def test_menu_limits_respected():
    r = solve(req(80, seed=3))
    assert len(r.weekMenu) <= 8
    for d in r.days:
        assert len(d.menu) <= 4
        assert all(m.portions >= 3 for m in d.menu) or d.solver.minBatchRelaxed


def test_repeat_limit():
    r = solve(req(50, seed=4))
    from collections import Counter
    cnt = Counter((a.ref, a.dishId) for a in r.assignments)
    assert max(cnt.values()) <= 2


def test_severe_cross_contact_excluded():
    r_in = req(10)
    r_in.hubAllergenFlags = ["sut"]
    r_in.users.append(UserIn(ref="ayse", allergies=["sut"], severe=True, scores={"kuru-fasulye": 50}))
    r = solve(r_in)
    assert any(x.ref == "ayse" and x.reason == "HUB_CROSS_CONTACT" for x in r.unassignable)
    assert all(a.ref != "ayse" for a in r.assignments)


def test_capacity_overflow_goes_to_unassignable():
    c = MenuConstraints(maxDailyDishes=4, maxWeekMenu=8, minBatch=3, dailyCapacity=20, varietyPenalty=40)
    r = solve(req(30, constraints=c))
    assert sum(1 for x in r.unassignable if x.reason == "CAPACITY") >= 10 - sum(
        1 for x in r.unassignable if x.reason != "CAPACITY")
    for d in r.days:
        assert sum(m.portions for m in d.menu) <= 20


def test_tiny_time_limit_falls_back_but_stays_safe():
    # Çok sıkı süre: çözücü çözümsüz kalabilir; açgözlü yedek her durumda menü üretmeli.
    r_in = req(400, seed=9, timeLimitSec=0.05)
    r = solve(r_in)
    assert r.validation.ok
    check_safety(r, r_in)
    assert len(r.days) == 5 and all(d.menu for d in r.days)


def test_greedy_only_mode():
    r_in = req(100, seed=2, useSolver=False)
    r = solve(r_in)
    assert r.validation.ok
    assert all(d.solver.status == "GREEDY" for d in r.days)


def test_profiles_grow_slower_than_users():
    small = solve(req(50, seed=5, useSolver=False)).stats.profiles
    big = solve(req(1000, seed=5, useSolver=False)).stats.profiles
    assert big < 1000 and big / small < 1000 / 50


def test_infeasible_min_batch_is_relaxed():
    # 2 kişi, min parti 3: katı kısıt imkânsız -> gevşetilmiş gün olarak işaretlenmeli.
    c = MenuConstraints(maxDailyDishes=4, maxWeekMenu=8, minBatch=3, dailyCapacity=50, varietyPenalty=40)
    r = solve(req(2, constraints=c))
    assert r.validation.ok
    assert all(d.solver.minBatchRelaxed for d in r.days)
    assert r.status == "DEGRADED"


def test_validator_catches_injected_allergen():
    from app.menu import prepare, validate
    from app.models import AssignmentOut
    r_in = req(5)
    r_in.users[0].allergies = ["gluten"]
    p = prepare(r_in)
    v = validate(r_in, p, [AssignmentOut(ref=r_in.users[0].ref, day=0, dishId="manti", score=10)], set())
    assert not v.ok and any(x.kind == "ALLERGEN" for x in v.violations)


def test_http_endpoint_roundtrip():
    client = TestClient(app)
    body = req(20).model_dump()
    res = client.post("/v1/menu/solve", json=body)
    assert res.status_code == 200
    data = res.json()
    assert data["validation"]["ok"] is True
    assert data["hubId"] == "hub-test"
    assert client.get("/health").json()["status"] == "UP"


def test_empty_dishes_rejected():
    client = TestClient(app)
    body = req(3).model_dump()
    body["dishes"] = []
    assert client.post("/v1/menu/solve", json=body).status_code == 422


@pytest.mark.parametrize("use_solver", [False, True])
def test_subscription_days_and_daily_capacity(use_solver):
    r_in = SolveRequest(hubId="hub-test", dishes=dishes(), users=[
        UserIn(ref="a", days=[0, 2]), UserIn(ref="b", days=[1, 3]),
    ], constraints=MenuConstraints(dailyCapacity=1, minBatch=1), useSolver=use_solver,
        timeLimitSec=5, workers=1)
    r = solve(r_in)
    assert r.validation.ok, r.validation.violations
    assert not r.unassignable
    assert {(a.ref, a.day) for a in r.assignments} == {("a", 0), ("a", 2), ("b", 1), ("b", 3)}
    assert r.days[4].menu == []
