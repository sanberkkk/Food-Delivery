"use server";

import { revalidatePath } from "next/cache";
import { toCells } from "./h3";
import { runWeeklyOptimization } from "./optimize";
import { loadStore, resetStore, saveStore } from "./store";
import type { AllergenId, WeekStatus } from "./types";

function refresh() {
  revalidatePath("/");
  revalidatePath("/harita");
  revalidatePath("/tercihler");
  revalidatePath("/menu");
  revalidatePath("/mutfak");
}

export async function getStore() {
  return loadStore();
}

export async function setDemoUser(userId: string) {
  const store = loadStore();
  store.demoUserId = userId;
  saveStore(store);
  refresh();
}

export async function savePreferences(form: {
  userId: string;
  allergies: AllergenId[];
  severeAllergy: boolean;
  likes: Record<string, number>;
}) {
  const store = loadStore();
  const user = store.users.find((item) => item.id === form.userId);
  if (!user) return;
  user.allergies = form.allergies;
  user.severeAllergy = form.severeAllergy;
  user.likes = form.likes;
  store.status = "DRAFT";
  store.plan = null;
  saveStore(store);
  refresh();
}

export async function addWaitlistPin(lat: number, lng: number, name: string) {
  const store = loadStore();
  const cells = toCells(lat, lng);
  store.users.push({
    id: `waitlist-${Date.now()}`,
    name: name || "Bekleme listesi",
    neighborhood: "Haritadan pin",
    lat,
    lng,
    ...cells,
    allergies: [],
    severeAllergy: false,
    likes: {},
    source: "waitlist",
  });
  saveStore(store);
  refresh();
}

export async function optimizeWeek() {
  const store = loadStore();
  store.status = "LOCKED";
  store.plan = runWeeklyOptimization(store);
  store.status = "OPTIMIZED";
  saveStore(store);
  refresh();
}

export async function setWeekStatus(status: WeekStatus) {
  const store = loadStore();
  store.status = status;
  saveStore(store);
  refresh();
}

export async function swapDish(userId: string, dishId: string) {
  const store = loadStore();
  if (!store.plan) return;
  const assignment = store.plan.assignments.find((item) => item.userId === userId);
  if (!assignment?.hubId) return;
  const hubPlan = store.plan.hubs.find((item) => item.hubId === assignment.hubId);
  if (!hubPlan?.dishIds.includes(dishId)) return;

  if (assignment.dishId) {
    hubPlan.portions[assignment.dishId] = Math.max(
      0,
      (hubPlan.portions[assignment.dishId] ?? 0) - 1,
    );
  }
  hubPlan.portions[dishId] = (hubPlan.portions[dishId] ?? 0) + 1;
  assignment.dishId = dishId;
  assignment.reason = "kullanıcı değişim penceresinde değiştirdi";
  store.status = "OPTIMIZED";
  saveStore(store);
  refresh();
}

export async function resetDemo() {
  resetStore();
  refresh();
}
