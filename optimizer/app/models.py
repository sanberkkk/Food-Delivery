"""Optimizer API sözleşmesi (Spring Boot ile ortak JSON şeması)."""
from __future__ import annotations

from pydantic import BaseModel, Field


class DishIn(BaseModel):
    id: str
    allergens: list[str] = Field(default_factory=list)


class UserIn(BaseModel):
    # Kimlik değil, takma ad (pseudonym): optimizer kişisel veri görmez.
    ref: str
    allergies: list[str] = Field(default_factory=list)
    severe: bool = False
    # Yemek id -> tam sayı puan (ör. 10..50). Eksik yemek = nötr puan.
    scores: dict[str, int] = Field(default_factory=dict)


class MenuConstraints(BaseModel):
    days: int = Field(5, ge=1, le=7)
    maxDailyDishes: int = Field(4, ge=1)
    maxWeekMenu: int = Field(8, ge=1)
    minBatch: int = Field(3, ge=1)
    dailyCapacity: int = Field(90, ge=1)
    maxPortionsPerDish: int | None = None
    maxRepeat: int = Field(2, ge=1)
    varietyPenalty: int = Field(8, ge=0)
    neutralScore: int = Field(30, ge=0)


class SolveRequest(BaseModel):
    hubId: str
    weekId: str | None = None
    dishes: list[DishIn]
    hubAllergenFlags: list[str] = Field(default_factory=list)
    users: list[UserIn]
    constraints: MenuConstraints = Field(default_factory=MenuConstraints)
    timeLimitSec: float = Field(10.0, gt=0, le=600)
    workers: int = Field(2, ge=1, le=32)
    useSolver: bool = True  # false: sadece açgözlü (karşılaştırma/test)


class MenuItem(BaseModel):
    dishId: str
    portions: int


class DaySolverInfo(BaseModel):
    status: str
    objective: float
    bound: float | None
    gapPct: float | None
    seconds: float
    fallback: bool
    minBatchRelaxed: bool
    variables: int


class DayResult(BaseModel):
    day: int
    menu: list[MenuItem]
    solver: DaySolverInfo


class AssignmentOut(BaseModel):
    ref: str
    day: int
    dishId: str
    score: int


class Unassignable(BaseModel):
    ref: str
    reason: str


class Violation(BaseModel):
    kind: str  # ALLERGEN | HUB_CROSS_CONTACT | MISSING | DUPLICATE | MIN_BATCH | CAPACITY | REPEAT | DAILY_VARIETY | WEEK_MENU
    severity: str  # SAFETY | QUALITY
    day: int | None = None
    ref: str | None = None
    dishId: str | None = None
    detail: str


class Validation(BaseModel):
    ok: bool  # SAFETY ihlali yok
    violations: list[Violation]


class SolveStats(BaseModel):
    users: int
    assignableUsers: int
    profiles: int
    maxVariables: int
    seconds: float
    objective: float
    idealUpperBound: float
    qualityPct: float | None
    fallbackDays: int


class SolveResponse(BaseModel):
    hubId: str
    weekId: str | None
    status: str  # OK | DEGRADED | FAILED
    weekMenu: list[str]
    days: list[DayResult]
    assignments: list[AssignmentOut]
    unassignable: list[Unassignable]
    validation: Validation
    stats: SolveStats


class DemandCell(BaseModel):
    cell: str
    weight: float = Field(ge=0)


class CandidateIn(BaseModel):
    id: str
    cell: str


class MclpRequest(BaseModel):
    demand: list[DemandCell]
    candidates: list[CandidateIn]
    existingHubCells: list[str] = Field(default_factory=list)
    ring: int = Field(3, ge=0, le=20)
    k: int = Field(1, ge=1)
    timeLimitSec: float = Field(10.0, gt=0, le=120)


class MclpChoice(BaseModel):
    id: str
    cell: str
    coveredWeight: float
    coveredCells: list[str]


class MclpResponse(BaseModel):
    status: str
    selected: list[MclpChoice]
    newlyCoveredWeight: float
    alreadyCoveredWeight: float
    uncoveredWeightBefore: float
    uncoveredWeightAfter: float
    totalWeight: float
    seconds: float
