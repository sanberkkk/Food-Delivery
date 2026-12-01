import h3
from fastapi.testclient import TestClient

from app.main import app
from app.mclp import solve_mclp
from app.models import CandidateIn, DemandCell, MclpRequest

SINCAN = h3.latlng_to_cell(39.959, 32.576, 8)
ETIMESGUT = h3.latlng_to_cell(39.946, 32.669, 8)
CANKAYA = h3.latlng_to_cell(39.9092, 32.8546, 8)


def demand():
    cells = []
    for c, w in [(SINCAN, 16), (ETIMESGUT, 10), (CANKAYA, 30)]:
        for i, n in enumerate(h3.grid_disk(c, 1)):
            cells.append(DemandCell(cell=n, weight=w if i == 0 else 1))
    return cells


def test_picks_largest_uncovered_cluster():
    r = solve_mclp(MclpRequest(
        demand=demand(),
        candidates=[CandidateIn(id="sincan", cell=SINCAN), CandidateIn(id="etimesgut", cell=ETIMESGUT)],
        existingHubCells=[CANKAYA], ring=2, k=1))
    assert r.status == "OPTIMAL"
    assert [s.id for s in r.selected] == ["sincan"]
    assert r.alreadyCoveredWeight > 0
    assert r.uncoveredWeightAfter < r.uncoveredWeightBefore


def test_k2_takes_both():
    r = solve_mclp(MclpRequest(
        demand=demand(),
        candidates=[CandidateIn(id="sincan", cell=SINCAN), CandidateIn(id="etimesgut", cell=ETIMESGUT)],
        existingHubCells=[CANKAYA], ring=2, k=2))
    assert {s.id for s in r.selected} == {"sincan", "etimesgut"}


def test_invalid_cell_is_422():
    client = TestClient(app)
    res = client.post("/v1/hubs/mclp", json={"demand": [{"cell": "nope", "weight": 1}], "candidates": []})
    assert res.status_code == 422
