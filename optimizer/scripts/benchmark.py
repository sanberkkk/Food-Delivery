#!/usr/bin/env python3
"""Kişi 3 süre ölçümü ve α duyarlılık denemesi.

Ortak backend gerekmez. Varsayılanlar contracts/model-params.yaml dosyasındandır.
β amaçta yoktur; bu betik onu değiştirmez.

Kullanım (optimizer/ içinde, venv aktif):
  python scripts/benchmark.py
"""
from __future__ import annotations

import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.menu import solve  # noqa: E402
from app.models import DishIn, MenuConstraints, SolveRequest, UserIn  # noqa: E402
from app.params import model_params  # noqa: E402

DISHES = [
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

# Seçilen çalışma noktası 40. Etrafındaki dört değer menünün değişip değişmediğini gösterir.
ALPHA_PROBE = (8, 16, 40, 80)


def users(n: int, seed: int = 1) -> list[UserIn]:
    rng = random.Random(seed)
    ids = [d.id for d in DISHES]
    out = []
    for i in range(n):
        alg = []
        r = rng.random()
        if r > 0.8:
            alg.append("sut")
        if r > 0.9:
            alg.append("gluten")
        out.append(UserIn(
            ref=f"u{i}",
            allergies=alg,
            severe=rng.random() > 0.7 and bool(alg),
            scores={d: rng.randint(1, 5) * 10 for d in ids if rng.random() > 0.3},
        ))
    return out


def run(n: int, penalty: int, params: dict) -> dict:
    req = SolveRequest(
        hubId="bench-istanbul",
        dishes=DISHES,
        users=users(n),
        constraints=MenuConstraints(
            days=int(params["days"]),
            maxDailyDishes=int(params["maxDailyDishes"]),
            maxWeekMenu=int(params["maxWeekMenu"]),
            minBatch=int(params["minBatch"]),
            dailyCapacity=max(250, n),
            maxRepeat=int(params["maxRepeat"]),
            varietyPenalty=penalty,
            neutralScore=int(params["neutralScore"]),
        ),
        timeLimitSec=float(params["timeLimitSec"]),
        workers=int(params["workers"]),
    )
    r = solve(req)
    row = {
        "users": n,
        "varietyPenalty": penalty,
        "profiles": r.stats.profiles,
        "status": r.status,
        "seconds": r.stats.seconds,
        "qualityPct": r.stats.qualityPct,
        "weekMenuSize": len(r.weekMenu),
        "fallbackDays": r.stats.fallbackDays,
        "validationOk": r.validation.ok,
        "objective": r.stats.objective,
    }
    print(json.dumps(row, ensure_ascii=False), flush=True)
    return row


def main() -> None:
    params = model_params()
    default_alpha = int(params["varietyPenalty"])
    scale = [run(n, default_alpha, params) for n in (200, 1000, 2000)]
    alpha = [run(200, a, params) for a in ALPHA_PROBE]
    payload = {
        "city": "Istanbul",
        "paramsSource": "contracts/model-params.yaml",
        "betaApplied": False,
        "betaInFile": params["beta"],
        "scale": scale,
        "alphaProbe": {
            "users": 200,
            "note": "Çalışma noktası α=40. 8, 16, 40 ve 80 menü genişliğini değiştiriyor mu diye bakılır.",
            "rows": alpha,
        },
    }
    out = ROOT / "benchmarks" / "latest.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {out}", flush=True)


if __name__ == "__main__":
    main()
