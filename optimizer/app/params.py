"""contracts/model-params.yaml — EM parametrelerinin tek kaynağı.

Optimizer varsayılanları bu dosyadan okunur. İstek gövdesinde gelen `constraints`
bu değerleri ezer; backend hub kapasitesini kendi tarafından ekler.

Amaç β × Σ puan − α × açık çeşit biçimindedir. İstekte `beta` yoksa buradaki
değer kullanılır.
"""
from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

_REQUIRED = (
    "varietyPenalty",
    "beta",
    "minBatch",
    "maxDailyDishes",
    "maxWeekMenu",
    "maxRepeat",
    "days",
    "neutralScore",
    "timeLimitSec",
    "workers",
    "defaultServiceRing",
)


def _candidates() -> list[Path]:
    here = Path(__file__).resolve()
    found: list[Path] = []
    env = os.getenv("MODEL_PARAMS_PATH")
    if env:
        found.append(Path(env))
    # Docker imajı: /srv/app/params.py → /srv/contracts/model-params.yaml
    found.append(here.parents[1] / "contracts" / "model-params.yaml")
    # Repo: optimizer/app/params.py → <kök>/contracts/model-params.yaml
    if len(here.parents) > 2:
        found.append(here.parents[2] / "contracts" / "model-params.yaml")
    return found


def _parse(text: str) -> dict[str, int | float]:
    out: dict[str, int | float] = {}
    for raw in text.splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line or ":" not in line:
            continue
        key, value = line.split(":", 1)
        key = key.strip()
        value = value.strip()
        if not key or not value:
            continue
        out[key] = float(value) if "." in value else int(value)
    missing = [k for k in _REQUIRED if k not in out]
    if missing:
        raise ValueError(f"model-params.yaml eksik alan: {', '.join(missing)}")
    return out


@lru_cache(maxsize=1)
def model_params() -> dict[str, int | float]:
    for path in _candidates():
        if path.is_file():
            return _parse(path.read_text(encoding="utf-8"))
    looked = ", ".join(str(p) for p in _candidates())
    raise FileNotFoundError(f"model-params.yaml bulunamadı. Bakılan yerler: {looked}")
