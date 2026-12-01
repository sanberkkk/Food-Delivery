// Spring Boot API'sinin JSON sözleşmesi (api/src/main/java/.../web/ApiController.java).

export type WeekStatus = "DRAFT" | "LOCKED" | "OPTIMIZED" | "CONFIRMED" | "IN_PRODUCTION" | "DELIVERED";

export type Week = {
  id: string;
  label: string;
  startsOn: string;
  cutoffAt: string;
  status: WeekStatus;
  version: number;
};

export type Allergen = { id: string; name: string };

export type Dish = {
  id: string;
  name: string;
  description: string;
  region: string;
  ingredientIds: string[];
  allergens: string[];
};

export type Catalog = {
  allergens: Allergen[];
  ingredients: { id: string; name: string; allergens: string[] }[];
  dishes: Dish[];
};

export type Overview = {
  week: Week;
  users: number;
  subscribers: number;
  waitlist: number;
  hubs: number;
  dishes: number;
  mealsAssigned: number;
  assignmentReasons: Record<string, number>;
};

export type UserSummary = { id: string; name: string; neighborhood: string; source: string };

export type User = {
  id: string;
  name: string;
  neighborhood: string;
  lat: number;
  lng: number;
  h3r7: string;
  h3r8: string;
  h3r9: string;
  source: "SUBSCRIBER" | "WAITLIST";
  subscriptionStatus: string;
  allergies: string[];
  severe: boolean;
  likes: Record<string, number>;
};

export type HubMatch = { userId: string; hubId: string | null; distance: number; reason: string };

export type UserProfile = { user: User; hubPreview: HubMatch; editable: boolean };

export type DayLabel = { day: number; name: string; date: string };

export type UserMenu = {
  weekId: string;
  weekLabel: string;
  status: WeekStatus;
  userId: string;
  userName: string;
  hubId: string | null;
  hubName: string | null;
  hubReason: string | null;
  days: {
    day: DayLabel;
    assigned?: { dishId: string; name: string; score: number; source: "OPTIMIZER" | "GREEDY" | "SWAP" };
    options: { dishId: string; name: string; portions: number; safe: boolean; allergens: string[] }[];
  }[];
};

export type KitchenHub = {
  hubId: string;
  name: string;
  neighborhood: string;
  dailyCapacity: number;
  users: number;
  allergenFlags: string[];
  weekMenu: string[];
  days: {
    day: DayLabel;
    total: number;
    items: { dishId: string; name: string; portions: number; allergens: string[] }[];
  }[];
};

export type SolveStats = {
  users: number;
  assignableUsers: number;
  profiles: number;
  maxVariables: number;
  seconds: number;
  objective: number;
  idealUpperBound: number;
  qualityPct: number | null;
  fallbackDays: number;
};

export type Job = {
  id: number;
  hubId: string;
  status: "QUEUED" | "RUNNING" | "DONE" | "FAILED";
  attempts: number;
  resultStatus?: "OK" | "DEGRADED" | "FAILED";
  stats?: SolveStats;
  validation?: { ok: boolean; violations: { kind: string; severity: string; day?: number; detail: string }[] };
  lastError?: string;
  finishedAt?: string;
};

export type ShortBatch = {
  hubId: string;
  hubName: string;
  day: number;
  dayName: string;
  date: string;
  dishId: string;
  dishName: string;
  portions: number;
  minBatch: number;
};

export type CurrentWeek = {
  week: Week;
  jobs: Job[];
  transitions: { from?: string; to: string; actor: string; note?: string; at: string }[];
  assignmentReasons: Record<string, number>;
  shortBatches: ShortBatch[];
  batchApproved: boolean;
};

export type SystemInfo = {
  optimizerUp: boolean;
  optimizerUrl: string;
  dbExtensions: string[];
  jobConcurrency: number;
  timeLimitSec: number;
  demoMode: boolean;
};

export type DemandCell = { cell: string; users: number; waitlist: number; covered: boolean };

export type HubView = {
  id: string;
  name: string;
  neighborhood: string;
  lat: number;
  lng: number;
  cell: string;
  serviceRing: number;
  dailyCapacity: number;
  allergenFlags: string[];
  ringCells: string[];
  usersInRingSql?: number;
};

export type Candidate = {
  id: string;
  name: string;
  neighborhood: string;
  lat: number;
  lng: number;
  h3r8: string;
  status: string;
};

export type MapData = {
  demand: DemandCell[];
  hubs: HubView[];
  candidates: Candidate[];
  stats: { cells: number; gapCells: number; usersInGap: number; waitlist: number; extensions: string[] };
};

export type MclpResult = {
  status: string;
  selected: { id: string; cell: string; coveredWeight: number; coveredCells: string[] }[];
  newlyCoveredWeight: number;
  alreadyCoveredWeight: number;
  uncoveredWeightBefore: number;
  uncoveredWeightAfter: number;
  totalWeight: number;
  seconds: number;
};
