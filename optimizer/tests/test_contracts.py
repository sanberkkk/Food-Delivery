import json
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app
from app.menu import solve
from app.models import SolveRequest

ROOT = Path(__file__).resolve().parents[2]
EXAMPLES = ROOT / "contracts" / "examples"


def test_health_reports_ortools():
    client = TestClient(app)
    body = client.get("/health").json()
    assert body["status"] == "UP"
    assert "ortools" in body and body["ortools"]


def test_small_example_is_safe_and_feeds_assignable_users():
    raw = json.loads((EXAMPLES / "menu-solve-request-small.json").read_text())
    req = SolveRequest.model_validate(raw)
    # p0 ağır süt alerjisi + hub süt işliyor → HUB_CROSS_CONTACT
    r = solve(req)
    assert r.validation.ok, r.validation.violations
    assert any(x.ref == "p0" and x.reason == "HUB_CROSS_CONTACT" for x in r.unassignable)
    assignable = {u.ref for u in req.users} - {x.ref for x in r.unassignable}
    fed = {(a.ref, a.day) for a in r.assignments}
    assert fed == {(ref, t) for ref in assignable for t in range(req.constraints.days)}
    client = TestClient(app)
    res = client.post("/v1/menu/solve", json=raw)
    assert res.status_code == 200
    assert res.json()["validation"]["ok"] is True


def test_infeasible_min_batch_example_degrades_not_fails():
    raw = json.loads((EXAMPLES / "menu-solve-request-infeasible-batch.json").read_text())
    r = solve(SolveRequest.model_validate(raw))
    assert r.validation.ok
    assert r.status == "DEGRADED"
    assert all(d.solver.minBatchRelaxed for d in r.days)
