"""Hub başına haftalık menü optimizasyonu.

Tasarım (sunum metni Bölüm 3.3 ile aynı):
  * Profil birleştirme: aynı izinli yemek kümesine ve puanlara sahip kullanıcılar
    tek bir tam sayı değişkeninde toplanır; model kullanıcı sayısıyla değil
    profil sayısıyla büyür.
  * Gün gün ayrıştırma: her gün ayrı CP-SAT modeli; haftalık tekrar sınırı ve
    haftalık menü sınırı önceki günlerden taşınır.
  * Açgözlü yedek: <1 sn'de çalışır, çözücüye ipucu (hint) verilir ve çözücü
    zamanında sonuç veremezse doğrudan kullanılır.
  * Bağımsız doğrulayıcı: çözüm kaynağından bağımsız olarak alerjen, çapraz
    bulaşma, eksik atama, parti, kapasite ve tekrar kurallarını kontrol eder.
"""
from __future__ import annotations

import time
from collections import Counter, defaultdict
from dataclasses import dataclass, field

from ortools.sat.python import cp_model

from .models import (
    AssignmentOut,
    DayResult,
    DaySolverInfo,
    MenuItem,
    SolveRequest,
    SolveResponse,
    SolveStats,
    Unassignable,
    Validation,
    Violation,
)

BIG = 10_000  # açgözlüde kapsanmayan profil için kazanç


@dataclass
class Prepared:
    dish_ids: list[str]
    dish_allergens: dict[str, set[str]]
    users: list  # UserIn (atanabilir, giriş sırasında)
    allowed: dict[str, dict[str, int]]  # ref -> {dishId: score}
    unassignable: list[Unassignable] = field(default_factory=list)


def prepare(req: SolveRequest) -> Prepared:
    dish_ids = [d.id for d in req.dishes]
    dish_allergens = {d.id: set(d.allergens) for d in req.dishes}
    flags = set(req.hubAllergenFlags)
    c = req.constraints
    out: list = []
    allowed: dict[str, dict[str, int]] = {}
    unassignable: list[Unassignable] = []
    seen: set[str] = set()
    daily_load = Counter()
    for u in req.users:
        if u.ref in seen:
            unassignable.append(Unassignable(ref=u.ref, reason="DUPLICATE_REF"))
            continue
        seen.add(u.ref)
        alg = set(u.allergies)
        if u.severe and alg & flags:
            unassignable.append(Unassignable(ref=u.ref, reason="HUB_CROSS_CONTACT"))
            continue
        ok = {d: int(u.scores.get(d, c.neutralScore)) for d in dish_ids if not (dish_allergens[d] & alg)}
        if not ok:
            unassignable.append(Unassignable(ref=u.ref, reason="NO_SAFE_DISH"))
            continue
        wanted = [t for t in range(c.days) if u.wants_day(t)]
        if any(daily_load[t] >= c.dailyCapacity for t in wanted):
            unassignable.append(Unassignable(ref=u.ref, reason="CAPACITY"))
            continue
        daily_load.update(wanted)
        out.append(u)
        allowed[u.ref] = ok
    return Prepared(dish_ids, dish_allergens, out, allowed, unassignable)


def ideal_upper_bound(p: Prepared, req: SolveRequest) -> float:
    c = req.constraints
    total = 0
    for u in p.users:
        ss = sorted(p.allowed[u.ref].values(), reverse=True)
        week: list[int] = []
        for s in ss:
            week += [s] * c.maxRepeat
        total += sum(week[:sum(u.wants_day(t) for t in range(c.days))])
    active_days = sum(any(u.wants_day(t) for u in p.users) for t in range(c.days))
    return float(c.beta * total - c.varietyPenalty * active_days) if p.users else 0.0


# ---------------------------------------------------------------- günlük model
GroupKey = tuple  # (izinli yemekler ve puanları, yasaklılar)


def build_groups(p: Prepared, used: dict[str, Counter], max_repeat: int, day: int):
    groups: Counter = Counter()
    members: dict[GroupKey, list[str]] = defaultdict(list)
    options: dict[GroupKey, dict[str, int]] = {}
    for u in p.users:
        if not u.wants_day(day):
            continue
        banned = frozenset(d for d, n in used[u.ref].items() if n >= max_repeat)
        opts = {d: s for d, s in p.allowed[u.ref].items() if d not in banned}
        if not opts:  # tekrar sınırı yüzünden hiç seçenek kalmadı: sınırı bu kişi için gevşet
            opts = dict(p.allowed[u.ref])
        key = tuple(sorted(opts.items()))
        groups[key] += 1
        members[key].append(u.ref)
        options[key] = opts
    return groups, members, options


def greedy_day(groups, options, week_menu: set[str], c, cap: int):
    """Açgözlü: kapsama + puan kazancına göre yemek seç, ata, küçük partileri temizle."""
    keys = list(groups)
    candidates = sorted({d for k in keys for d in options[k]})
    room = c.maxWeekMenu - len(week_menu)

    def best(k, sel):
        vals = [options[k][d] for d in sel if d in options[k]]
        return max(vals) if vals else None

    sel: list[str] = []
    while len(sel) < c.maxDailyDishes:
        pick, pick_gain = None, 0
        for d in candidates:
            if d in sel or (d not in week_menu and room <= 0):
                continue
            gain = 0
            for k in keys:
                if d not in options[k]:
                    continue
                cur = best(k, sel)
                gain += groups[k] * (BIG if cur is None else max(0, options[k][d] - cur))
            if gain > pick_gain:
                pick, pick_gain = d, gain
        if pick is None:
            break
        sel.append(pick)
        if pick not in week_menu:
            room -= 1
    # Kapsanmayan profil kaldıysa (sınırlar yüzünden) sınırı aşarak kapsa; doğrulayıcı işaretler.
    for k in keys:
        if best(k, sel) is None:
            d = max(options[k], key=lambda x: options[k][x])
            sel.append(d)

    def assign(sel_list):
        load: Counter = Counter()
        a: dict = {}
        order = sorted(keys, key=lambda k: sum(1 for d in sel_list if d in options[k]))
        for k in order:
            left = groups[k]
            ranked = sorted(((options[k][d], d) for d in sel_list if d in options[k]), reverse=True)
            for _, d in ranked:
                take = min(left, cap - load[d])
                if take > 0:
                    a[(k, d)] = a.get((k, d), 0) + take
                    load[d] += take
                    left -= take
                if not left:
                    break
            if left:  # kapasite doldu: en iyi seçeneğe yine de ver (doğrulayıcı CAPACITY işaretler)
                d = ranked[0][1]
                a[(k, d)] = a.get((k, d), 0) + left
                load[d] += left
        return a, load

    a, load = assign(sel)
    total = sum(groups.values())
    for _ in range(len(sel)):
        small = [d for d in sel if 0 < load[d] < c.minBatch]
        if not small:
            break
        drop = min(small, key=lambda d: load[d])
        sel2 = [d for d in sel if d != drop]
        if any(best(k, sel2) is None for k in keys):
            break
        a2, load2 = assign(sel2)
        if sum(load2.values()) < total:
            break
        sel, a, load = sel2, a2, load2
    obj = c.beta * sum(options[k][d] * n for (k, d), n in a.items()) - c.varietyPenalty * sum(1 for d in sel if load[d] > 0)
    return a, float(obj)


def solve_day_cpsat(groups, options, week_menu, c, cap, min_batch, time_limit, workers, hint):
    m = cp_model.CpModel()
    candidates = sorted({d for k in groups for d in options[k]})
    z = {d: m.NewBoolVar(f"z_{d}") for d in candidates}
    n: dict = {}
    cols: dict[str, list] = defaultdict(list)
    obj = []
    for gi, (k, cnt) in enumerate(groups.items()):
        row = []
        for d, s in options[k].items():
            v = m.NewIntVar(0, cnt, f"n_{gi}_{d}")
            m.Add(v <= cnt * z[d])
            n[(k, d)] = v
            row.append(v)
            cols[d].append(v)
            obj.append(c.beta * s * v)
        m.Add(sum(row) == cnt)
    for d in candidates:
        m.Add(sum(cols[d]) >= min_batch * z[d])
        m.Add(sum(cols[d]) <= cap * z[d])
    m.Add(sum(z.values()) <= c.maxDailyDishes)
    new = [z[d] for d in candidates if d not in week_menu]
    m.Add(len(week_menu) + sum(new) <= c.maxWeekMenu)
    # Amaç: β × Σ puan − α × açık çeşit. β istekte yoksa model-params.yaml varsayılanı.
    m.Maximize(sum(obj) - c.varietyPenalty * sum(z.values()))
    if hint:
        chosen = {d for (k, d), cnt in hint.items() if cnt}
        for key, var in n.items():
            m.AddHint(var, hint.get(key, 0))
        for d, var in z.items():
            m.AddHint(var, 1 if d in chosen else 0)
    s = cp_model.CpSolver()
    s.parameters.max_time_in_seconds = max(0.2, time_limit)
    s.parameters.num_search_workers = workers
    s.parameters.random_seed = 7
    st = s.Solve(m)
    status = s.StatusName(st)
    if st in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        a = {key: int(s.Value(v)) for key, v in n.items() if s.Value(v)}
        bound = s.BestObjectiveBound()
        return status, a, s.ObjectiveValue(), bound, len(n) + len(z)
    return status, None, None, None, len(n) + len(z)


# ---------------------------------------------------------------- doğrulayıcı
def validate(req: SolveRequest, p: Prepared, assignments: list[AssignmentOut], relaxed_days: set[int]) -> Validation:
    c = req.constraints
    flags = set(req.hubAllergenFlags)
    users = {u.ref: u for u in req.users}
    v: list[Violation] = []
    per_user_day: Counter = Counter()
    per_day_dish: Counter = Counter()
    per_user_dish: Counter = Counter()
    for a in assignments:
        u = users.get(a.ref)
        if u is None:
            v.append(Violation(kind="UNKNOWN_USER", severity="SAFETY", day=a.day, ref=a.ref, detail="tanımsız kullanıcı"))
            continue
        if a.dishId not in p.dish_allergens:
            v.append(Violation(kind="UNKNOWN_DISH", severity="SAFETY", day=a.day, ref=a.ref, dishId=a.dishId, detail="tanımsız yemek"))
            continue
        hit = p.dish_allergens[a.dishId] & set(u.allergies)
        if hit:
            v.append(Violation(kind="ALLERGEN", severity="SAFETY", day=a.day, ref=a.ref, dishId=a.dishId,
                               detail=f"alerjen: {', '.join(sorted(hit))}"))
        if u.severe and set(u.allergies) & flags:
            v.append(Violation(kind="HUB_CROSS_CONTACT", severity="SAFETY", day=a.day, ref=a.ref,
                               detail="ağır alerji ve hub bu alerjeni işliyor"))
        if not (0 <= a.day < c.days) or not u.wants_day(a.day):
            v.append(Violation(kind="UNSCHEDULED", severity="SERVICE", day=a.day, ref=a.ref, detail="abonelik günü değil"))
        per_user_day[(a.ref, a.day)] += 1
        per_day_dish[(a.day, a.dishId)] += 1
        per_user_dish[(a.ref, a.dishId)] += 1
    for u in p.users:
        for t in range(c.days):
            if not u.wants_day(t):
                continue
            k = per_user_day[(u.ref, t)]
            if k == 0:
                v.append(Violation(kind="MISSING", severity="SERVICE", day=t, ref=u.ref, detail="bu gün yemek atanmadı"))
            elif k > 1:
                v.append(Violation(kind="DUPLICATE", severity="SERVICE", day=t, ref=u.ref, detail=f"{k} yemek atandı"))
    cap = c.maxPortionsPerDish or c.dailyCapacity
    for (t, d), k in per_day_dish.items():
        if k < c.minBatch and t not in relaxed_days:
            v.append(Violation(kind="MIN_BATCH", severity="QUALITY", day=t, dishId=d, detail=f"{k} porsiyon < {c.minBatch}"))
        if k > cap:
            v.append(Violation(kind="CAPACITY", severity="QUALITY", day=t, dishId=d, detail=f"{k} porsiyon > {cap}"))
    for t in range(c.days):
        k = sum(1 for (tt, _) in per_day_dish if tt == t)
        if k > c.maxDailyDishes:
            v.append(Violation(kind="DAILY_VARIETY", severity="QUALITY", day=t, detail=f"{k} çeşit > {c.maxDailyDishes}"))
    week = {d for (_, d) in per_day_dish}
    if len(week) > c.maxWeekMenu:
        v.append(Violation(kind="WEEK_MENU", severity="QUALITY", detail=f"{len(week)} yemek > {c.maxWeekMenu}"))
    for (ref, d), k in per_user_dish.items():
        if k > c.maxRepeat:
            v.append(Violation(kind="REPEAT", severity="QUALITY", ref=ref, dishId=d, detail=f"{k} kez > {c.maxRepeat}"))
    ok = not any(x.severity in ("SAFETY", "SERVICE") for x in v)
    return Validation(ok=ok, violations=v)


def _day_quality_ok(groups, a, c, cap, min_batch) -> bool:
    load: Counter = Counter()
    for (_, d), cnt in a.items():
        load[d] += cnt
    if len([d for d in load if load[d]]) > c.maxDailyDishes:
        return False
    return all(min_batch <= x <= cap for x in load.values() if x)


# ---------------------------------------------------------------- ana akış
def solve(req: SolveRequest) -> SolveResponse:
    t_start = time.time()
    c = req.constraints
    p = prepare(req)
    cap = c.maxPortionsPerDish or c.dailyCapacity
    used: dict[str, Counter] = {u.ref: Counter() for u in p.users}
    week_menu: set[str] = set()
    assignments: list[AssignmentOut] = []
    days: list[DayResult] = []
    relaxed_days: set[int] = set()
    total_obj = 0.0
    fallback_days = 0
    max_vars = 0
    profiles_day0 = 0
    per_day_limit = req.timeLimitSec / c.days

    for t in range(c.days):
        if not any(u.wants_day(t) for u in p.users):
            days.append(DayResult(day=t, menu=[], solver=DaySolverInfo(
                status="EMPTY", objective=0, bound=None, gapPct=None, seconds=0, fallback=False,
                minBatchRelaxed=False, variables=0)))
            continue
        groups, members, options = build_groups(p, used, c.maxRepeat, t)
        if t == 0:
            profiles_day0 = len(groups)
        t0 = time.time()
        g_assign, g_obj = greedy_day(groups, options, week_menu, c, cap)
        min_batch = c.minBatch
        status, a, obj, bound, nvars = "SKIPPED", None, None, None, 0
        if req.useSolver:
            status, a, obj, bound, nvars = solve_day_cpsat(
                groups, options, week_menu, c, cap, min_batch, per_day_limit, req.workers, g_assign)
            if status == "INFEASIBLE":
                min_batch = 1
                relaxed_days.add(t)
                status, a, obj, bound, nvars = solve_day_cpsat(
                    groups, options, week_menu, c, cap, min_batch, per_day_limit, req.workers, g_assign)
        greedy_ok = _day_quality_ok(groups, g_assign, c, cap, min_batch)
        fallback = False
        if not req.useSolver:
            status, a, obj, bound = "GREEDY", g_assign, g_obj, None
        elif a is None:
            # Çözücü süre içinde çözüm bulamadı: açgözlü yedek devreye girer.
            fallback = True
            fallback_days += 1
            status, a, obj, bound = f"{status}->GREEDY", g_assign, g_obj, None
        elif greedy_ok and g_obj > obj:
            status, a, obj, bound = f"{status}+GREEDY_BETTER", g_assign, g_obj, None
        gap = None
        if bound is not None and obj:
            gap = round(abs(bound - obj) / max(1.0, abs(obj)) * 100, 3)
        max_vars = max(max_vars, nvars)
        total_obj += obj or 0

        load: Counter = Counter()
        for (k, d), cnt in sorted(a.items(), key=lambda kv: (kv[0][1], str(kv[0][0]))):
            if not cnt:
                continue
            refs = members[k][:cnt]
            members[k] = members[k][cnt:]
            for ref in refs:
                s = p.allowed[ref][d]
                assignments.append(AssignmentOut(ref=ref, day=t, dishId=d, score=s))
                used[ref][d] += 1
            load[d] += cnt
            week_menu.add(d)
        days.append(DayResult(
            day=t,
            menu=[MenuItem(dishId=d, portions=k) for d, k in sorted(load.items(), key=lambda x: -x[1])],
            solver=DaySolverInfo(status=status, objective=float(obj or 0), bound=bound, gapPct=gap,
                                 seconds=round(time.time() - t0, 3), fallback=fallback,
                                 minBatchRelaxed=t in relaxed_days, variables=nvars),
        ))

    validation = validate(req, p, assignments, relaxed_days)
    ub = ideal_upper_bound(p, req)
    if not validation.ok:
        status = "FAILED"
    elif fallback_days or relaxed_days or validation.violations:
        status = "DEGRADED"
    else:
        status = "OK"
    return SolveResponse(
        hubId=req.hubId,
        weekId=req.weekId,
        status=status,
        weekMenu=sorted(week_menu),
        days=days,
        assignments=assignments,
        unassignable=p.unassignable,
        validation=validation,
        stats=SolveStats(
            users=len(req.users),
            assignableUsers=len(p.users),
            profiles=profiles_day0,
            maxVariables=max_vars,
            seconds=round(time.time() - t_start, 3),
            objective=total_obj,
            idealUpperBound=ub,
            qualityPct=round(100 * total_obj / ub, 2) if ub > 0 else None,
            fallbackDays=fallback_days,
        ),
    )
