import { dishAllergens, dishHasAllergen } from "./catalog";
import { cellDistance, serviceArea } from "./h3";
import type { Assignment, Dish, Hub, HubPlan, Store, User, WeeklyPlan } from "./types";

const ALPHA = 8;
const BETA = 1;
const MIN_BATCH = 3;

function combinations<T>(items: T[], k: number): T[][] {
  const result: T[][] = [];
  const walk = (start: number, acc: T[]) => {
    if (acc.length === k) {
      result.push([...acc]);
      return;
    }
    for (let i = start; i < items.length; i += 1) {
      acc.push(items[i]!);
      walk(i + 1, acc);
      acc.pop();
    }
  };
  walk(0, []);
  return result;
}

export function nearestHub(user: User, hubs: Hub[]): { hub: Hub; distance: number } | null {
  let best: { hub: Hub; distance: number } | null = null;
  for (const hub of hubs) {
    const area = new Set(serviceArea(hub.h3r8));
    if (!area.has(user.h3r8)) continue;
    if (user.severeAllergy && user.allergies.some((a) => hub.allergenFlags.includes(a))) {
      continue;
    }
    const distance = cellDistance(user.h3r8, hub.h3r8);
    if (!best || distance < best.distance) best = { hub, distance };
  }
  return best;
}

export function preferenceScore(user: User, dish: Dish): number {
  const fromDish = user.likes[dish.id];
  if (fromDish) return fromDish;
  const ingredientScores = dish.ingredientIds
    .map((id) => user.likes[id])
    .filter((value): value is number => typeof value === "number");
  if (ingredientScores.length) {
    return ingredientScores.reduce((a, b) => a + b, 0) / ingredientScores.length;
  }
  return 3;
}

export function isSafeForUser(user: User, dish: Dish, hub: Hub): boolean {
  if (user.allergies.some((allergen) => dishHasAllergen(dish, allergen))) return false;
  if (user.severeAllergy && user.allergies.some((a) => hub.allergenFlags.includes(a))) {
    return false;
  }
  return true;
}

function optimizeHub(hub: Hub, users: User[], dishes: Dish[], allHubs: Hub[]) {
  const eligible = users.filter((user) => nearestHub(user, allHubs)?.hub.id === hub.id);
  const dishPool = dishes.filter((dish) =>
    eligible.some((user) => isSafeForUser(user, dish, hub)),
  );

  const maxK = Math.min(hub.maxVarieties, dishPool.length, eligible.length);
  let best: {
    selected: Dish[];
    assignments: Assignment[];
    portions: Record<string, number>;
    objective: number;
    averageScore: number;
  } | null = null;

  for (let k = 1; k <= maxK; k += 1) {
    for (const combo of combinations(dishPool, k)) {
      const assignments: Assignment[] = [];
      const portions: Record<string, number> = Object.fromEntries(combo.map((d) => [d.id, 0]));
      let feasible = true;
      let scoreSum = 0;

      for (const user of eligible) {
        const options = combo
          .filter((dish) => isSafeForUser(user, dish, hub))
          .map((dish) => ({ dish, score: preferenceScore(user, dish) }))
          .sort((a, b) => b.score - a.score);
        if (!options.length) {
          feasible = false;
          break;
        }
        const chosen = options[0]!;
        portions[chosen.dish.id] += 1;
        scoreSum += chosen.score;
        assignments.push({
          userId: user.id,
          hubId: hub.id,
          dishId: chosen.dish.id,
          score: chosen.score,
          reason: "hub menüsünden en yüksek tercih",
        });
      }

      if (!feasible) continue;
      const undersized = Object.values(portions).some((count) => count > 0 && count < MIN_BATCH);
      if (undersized) continue;
      const totalPortions = Object.values(portions).reduce((a, b) => a + b, 0);
      if (totalPortions > hub.capacityPortions) continue;

      const objective = ALPHA * k - BETA * scoreSum;
      if (!best || objective < best.objective) {
        best = {
          selected: combo,
          assignments,
          portions,
          objective,
          averageScore: scoreSum / Math.max(eligible.length, 1),
        };
      }
    }
  }

  if (!best) {
    for (let k = 1; k <= maxK; k += 1) {
      for (const combo of combinations(dishPool, k)) {
        const assignments: Assignment[] = [];
        const portions: Record<string, number> = Object.fromEntries(combo.map((d) => [d.id, 0]));
        let feasible = true;
        let scoreSum = 0;
        for (const user of eligible) {
          const options = combo
            .filter((dish) => isSafeForUser(user, dish, hub))
            .map((dish) => ({ dish, score: preferenceScore(user, dish) }))
            .sort((a, b) => b.score - a.score);
          if (!options.length) {
            feasible = false;
            break;
          }
          const chosen = options[0]!;
          portions[chosen.dish.id] += 1;
          scoreSum += chosen.score;
          assignments.push({
            userId: user.id,
            hubId: hub.id,
            dishId: chosen.dish.id,
            score: chosen.score,
            reason: "min parti esnetildi",
          });
        }
        if (!feasible) continue;
        const objective = ALPHA * k - BETA * scoreSum + 20;
        if (!best || objective < best.objective) {
          best = {
            selected: combo,
            assignments,
            portions,
            objective,
            averageScore: scoreSum / Math.max(eligible.length, 1),
          };
        }
      }
    }
  }

  if (!best) {
    return {
      plan: {
        hubId: hub.id,
        dishIds: [],
        portions: {},
        coveredUsers: 0,
        averageScore: 0,
        objective: Number.POSITIVE_INFINITY,
      } satisfies HubPlan,
      assignments: eligible.map(
        (user): Assignment => ({
          userId: user.id,
          hubId: hub.id,
          dishId: null,
          score: 0,
          reason: "kapasite veya alerjen kısıtı nedeniyle atanamadı",
        }),
      ),
    };
  }

  return {
    plan: {
      hubId: hub.id,
      dishIds: best.selected.map((dish) => dish.id),
      portions: best.portions,
      coveredUsers: best.assignments.filter((item) => item.dishId).length,
      averageScore: Number(best.averageScore.toFixed(2)),
      objective: Number(best.objective.toFixed(2)),
    } satisfies HubPlan,
    assignments: best.assignments,
  };
}

export function runWeeklyOptimization(store: Store): WeeklyPlan {
  const assignments: Assignment[] = [];
  const hubPlans: HubPlan[] = [];
  const assigned = new Set<string>();

  for (const hub of store.hubs) {
    const result = optimizeHub(hub, store.users, store.dishes, store.hubs);
    hubPlans.push(result.plan);
    for (const assignment of result.assignments) {
      assignments.push(assignment);
      assigned.add(assignment.userId);
    }
  }

  for (const user of store.users) {
    if (assigned.has(user.id)) continue;
    const match = nearestHub(user, store.hubs);
    assignments.push({
      userId: user.id,
      hubId: match?.hub.id ?? null,
      dishId: null,
      score: 0,
      reason: match
        ? "hub bulundu ama menüye sığmadı"
        : "hiçbir hub hizmet alanında değil — hub aranacak bölge",
    });
  }

  const demand = new Map<string, number>();
  for (const user of store.users) {
    demand.set(user.h3r8, (demand.get(user.h3r8) ?? 0) + 1);
  }

  return {
    weekLabel: store.weekLabel,
    generatedAt: new Date().toISOString(),
    alpha: ALPHA,
    beta: BETA,
    hubs: hubPlans,
    assignments,
    uncoveredUserIds: assignments.filter((item) => !item.dishId).map((item) => item.userId),
    hotspotCells: [...demand.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([cell, count]) => ({ cell, demand: count })),
  };
}

export { dishAllergens };
