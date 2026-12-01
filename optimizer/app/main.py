"""YemekKapımda optimizasyon servisi (FastAPI + OR-Tools CP-SAT).

Durumsuz (stateless) bir hesaplama servisi: veritabanına erişmez, kişisel veri görmez
(kullanıcılar takma ad `ref` ile gelir). Spring Boot API'si iş kuyruğundan aldığı her
hub için bu servisi çağırır; yatay ölçekleme için örnek sayısını artırmak yeterlidir.
"""
from __future__ import annotations

import logging
import os

from importlib.metadata import version as pkg_version

from fastapi import FastAPI, HTTPException
from fastapi.concurrency import run_in_threadpool

from . import __version__
from .mclp import solve_mclp
from .menu import solve
from .models import MclpRequest, MclpResponse, SolveRequest, SolveResponse

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
log = logging.getLogger("optimizer")

MAX_USERS = int(os.getenv("OPTIMIZER_MAX_USERS", "20000"))

app = FastAPI(
    title="YemekKapımda Optimizer",
    version=__version__,
    description="Hub başına haftalık menü optimizasyonu ve hub yeri seçimi (MCLP).",
)


@app.get("/health")
def health() -> dict:
    # status=UP: Spring OptimizerClient.healthy() bunu bekler. ortools alanı G1 sağlık kontrolü içindir.
    return {"status": "UP", "version": __version__, "ortools": pkg_version("ortools")}


@app.post("/v1/menu/solve", response_model=SolveResponse)
async def menu_solve(req: SolveRequest) -> SolveResponse:
    if len(req.users) > MAX_USERS:
        raise HTTPException(413, f"en fazla {MAX_USERS} kullanıcı")
    if not req.dishes:
        raise HTTPException(422, "yemek listesi boş")
    # CPU yoğun çözüm olay döngüsünü bloklamasın.
    res = await run_in_threadpool(solve, req)
    log.info("hub=%s users=%d profiles=%d status=%s quality=%s fallbackDays=%d sec=%.2f",
             req.hubId, res.stats.users, res.stats.profiles, res.status, res.stats.qualityPct,
             res.stats.fallbackDays, res.stats.seconds)
    return res


@app.post("/v1/hubs/mclp", response_model=MclpResponse)
async def hubs_mclp(req: MclpRequest) -> MclpResponse:
    try:
        return await run_in_threadpool(solve_mclp, req)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
