"""Maksimal Kapsama Konum Problemi (Church & ReVelle, 1974) — H3 hücreleri üzerinde.

Talep düğümleri: H3 hücreleri (ağırlık = haftalık talep / bekleme listesi).
Aday tesisler: başvuran mutfakların hücreleri.
Kapsama: aday hücresinden grid mesafesi <= ring olan hücreler (h3.grid_disk).
Mevcut hub'ların zaten kapsadığı talep hedefe dahil edilmez (yalnızca yeni kapsama).
"""
from __future__ import annotations

import time

import h3
from ortools.sat.python import cp_model

from .models import MclpChoice, MclpRequest, MclpResponse


def _disk(cell: str, ring: int) -> set[str]:
    return set(h3.grid_disk(cell, ring))


def solve_mclp(req: MclpRequest) -> MclpResponse:
    t0 = time.time()
    weight: dict[str, float] = {}
    for d in req.demand:
        if not h3.is_valid_cell(d.cell):
            raise ValueError(f"geçersiz H3 hücresi: {d.cell}")
        weight[d.cell] = weight.get(d.cell, 0.0) + d.weight
    total = sum(weight.values())

    already: set[str] = set()
    for c in req.existingHubCells:
        already |= _disk(c, req.ring)
    already_w = sum(w for c, w in weight.items() if c in already)
    open_cells = {c: w for c, w in weight.items() if c not in already and w > 0}

    cover: dict[str, set[str]] = {}
    for cand in req.candidates:
        if not h3.is_valid_cell(cand.cell):
            raise ValueError(f"geçersiz aday hücresi: {cand.cell}")
        cover[cand.id] = _disk(cand.cell, req.ring) & set(open_cells)

    m = cp_model.CpModel()
    x = {c.id: m.NewBoolVar(f"x_{c.id}") for c in req.candidates}
    y = {cell: m.NewBoolVar(f"y_{cell}") for cell in open_cells}
    by_cell: dict[str, list] = {cell: [] for cell in open_cells}
    for cid, cells in cover.items():
        for cell in cells:
            by_cell[cell].append(x[cid])
    for cell, var in y.items():
        if by_cell[cell]:
            m.Add(var <= sum(by_cell[cell]))
        else:
            m.Add(var == 0)
    m.Add(sum(x.values()) <= req.k)
    scale = 1000  # ağırlıklar ondalıklı olabilir; CP-SAT tam sayı ister
    m.Maximize(sum(int(round(open_cells[c] * scale)) * y[c] for c in y))
    s = cp_model.CpSolver()
    s.parameters.max_time_in_seconds = req.timeLimitSec
    s.parameters.num_search_workers = 2
    st = s.Solve(m)
    status = s.StatusName(st)
    selected: list[MclpChoice] = []
    covered_now: set[str] = set()
    if st in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        cand_by_id = {c.id: c for c in req.candidates}
        for cid, var in x.items():
            if s.Value(var):
                cells = sorted(cover[cid])
                covered_now |= cover[cid]
                selected.append(MclpChoice(
                    id=cid, cell=cand_by_id[cid].cell,
                    coveredWeight=round(sum(open_cells[c] for c in cover[cid]), 3),
                    coveredCells=cells))
        selected.sort(key=lambda ch: -ch.coveredWeight)
    new_w = sum(open_cells[c] for c in covered_now)
    before = total - already_w
    return MclpResponse(
        status=status,
        selected=selected,
        newlyCoveredWeight=round(new_w, 3),
        alreadyCoveredWeight=round(already_w, 3),
        uncoveredWeightBefore=round(before, 3),
        uncoveredWeightAfter=round(before - new_w, 3),
        totalWeight=round(total, 3),
        seconds=round(time.time() - t0, 3),
    )
