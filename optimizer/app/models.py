"""Optimizer API sözleşmesi (Spring Boot ile ortak JSON şeması)."""
from __future__ import annotations

from pydantic import BaseModel, Field, model_validator

from .params import model_params

_P = model_params()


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
    days: list[int] | None = None

    def wants_day(self, day: int) -> bool:
        return self.days is None or day in self.days


class MenuConstraints(BaseModel):
    # Günlük kapasite hub'a aittir; yaml'da yok, backend isterken gönderir.
    days: int = Field(int(_P["days"]), ge=1, le=7)
    maxDailyDishes: int = Field(int(_P["maxDailyDishes"]), ge=1)
    maxWeekMenu: int = Field(int(_P["maxWeekMenu"]), ge=1)
    minBatch: int = Field(int(_P["minBatch"]), ge=1)
    dailyCapacity: int = Field(90, ge=1)
    maxPortionsPerDish: int | None = None
    maxRepeat: int = Field(int(_P["maxRepeat"]), ge=1)
    varietyPenalty: int = Field(int(_P["varietyPenalty"]), ge=0)
    # β: puan teriminin ağırlığı. contracts/model-params.yaml.
    beta: int = Field(int(_P["beta"]), ge=0)
    neutralScore: int = Field(int(_P["neutralScore"]), ge=0)


class SolveRequest(BaseModel):
    hubId: str
    weekId: str | None = None
    dishes: list[DishIn]
    hubAllergenFlags: list[str] = Field(default_factory=list)
    users: list[UserIn]
    constraints: MenuConstraints = Field(default_factory=MenuConstraints)
    timeLimitSec: float = Field(float(_P["timeLimitSec"]), gt=0, le=600)
    workers: int = Field(int(_P["workers"]), ge=1, le=32)
    useSolver: bool = True  # false: sadece açgözlü (karşılaştırma/test)

    @model_validator(mode="after")
    def valid_days(self):
        for u in self.users:
            if u.days is not None and (not u.days or len(set(u.days)) != len(u.days)
                                       or any(d < 0 or d >= self.constraints.days for d in u.days)):
                raise ValueError("Geçersiz abonelik günleri")
        return self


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
