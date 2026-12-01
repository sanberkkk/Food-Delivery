export type WeekStatus =
  | "DRAFT"
  | "LOCKED"
  | "OPTIMIZED"
  | "CONFIRMED"
  | "IN_PRODUCTION"
  | "DELIVERED";

export type AllergenId =
  | "gluten"
  | "sut"
  | "yumurta"
  | "fistik"
  | "kabuklu_yemis"
  | "susam"
  | "balik"
  | "kabuklu_deniz";

export type Ingredient = {
  id: string;
  name: string;
  allergens: AllergenId[];
};

export type Dish = {
  id: string;
  name: string;
  description: string;
  ingredientIds: string[];
  region: string;
};

export type Hub = {
  id: string;
  name: string;
  neighborhood: string;
  lat: number;
  lng: number;
  h3r8: string;
  capacityPortions: number;
  maxVarieties: number;
  allergenFlags: AllergenId[];
};

export type User = {
  id: string;
  name: string;
  neighborhood: string;
  lat: number;
  lng: number;
  h3r7: string;
  h3r8: string;
  h3r9: string;
  allergies: AllergenId[];
  severeAllergy: boolean;
  likes: Record<string, number>;
  source: "waitlist" | "subscriber";
};

export type Assignment = {
  userId: string;
  hubId: string | null;
  dishId: string | null;
  score: number;
  reason: string;
};

export type HubPlan = {
  hubId: string;
  dishIds: string[];
  portions: Record<string, number>;
  coveredUsers: number;
  averageScore: number;
  objective: number;
};

export type WeeklyPlan = {
  weekLabel: string;
  generatedAt: string;
  alpha: number;
  beta: number;
  hubs: HubPlan[];
  assignments: Assignment[];
  uncoveredUserIds: string[];
  hotspotCells: { cell: string; demand: number }[];
};

export type Store = {
  weekLabel: string;
  status: WeekStatus;
  demoUserId: string;
  allergens: { id: AllergenId; name: string }[];
  ingredients: Ingredient[];
  dishes: Dish[];
  hubs: Hub[];
  users: User[];
  plan: WeeklyPlan | null;
};
