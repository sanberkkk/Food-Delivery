import h3
from fastapi.testclient import TestClient

from app.main import app
from app.mclp import solve_mclp
from app.models import CandidateIn, DemandCell, MclpRequest

KADIKOY = h3.latlng_to_cell(40.9903, 29.029, 8)
SISLI = h3.latlng_to_cell(41.0602, 28.9878, 8)
PENDIK = h3.latlng_to_cell(40.8775, 29.251, 8)
KARTAL = h3.latlng_to_cell(40.9109, 29.189, 8)


def demand():
    cells = []
    for c, w in [(PENDIK, 16), (KARTAL, 10), (KADIKOY, 30)]:
        for i, n in enumerate(h3.grid_disk(c, 1)):
            cells.append(DemandCell(cell=n, weight=w if i == 0 else 1))
    return cells


def test_picks_largest_uncovered_cluster():
    r = solve_mclp(MclpRequest(
        demand=demand(),
        candidates=[CandidateIn(id="pendik", cell=PENDIK), CandidateIn(id="kartal", cell=KARTAL)],
        existingHubCells=[KADIKOY], ring=2, k=1))
    assert r.status == "OPTIMAL"
    assert [s.id for s in r.selected] == ["pendik"]
    assert r.alreadyCoveredWeight > 0
    assert r.uncoveredWeightAfter < r.uncoveredWeightBefore


def test_k2_takes_both():
    r = solve_mclp(MclpRequest(
        demand=demand(),
        candidates=[CandidateIn(id="pendik", cell=PENDIK), CandidateIn(id="kartal", cell=KARTAL)],
        existingHubCells=[SISLI], ring=2, k=2))
    assert {s.id for s in r.selected} == {"pendik", "kartal"}


def test_invalid_cell_is_422():
    client = TestClient(app)
    res = client.post("/v1/hubs/mclp", json={"demand": [{"cell": "nope", "weight": 1}], "candidates": []})
    assert res.status_code == 422
