"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { api, ApiError } from "./api";
import type { MclpResult, WeekStatus } from "./types";

const DEMO_USER = "yk_demo_user";
const FLASH = "yk_flash";

async function flash(message: string, kind: "ok" | "error" = "ok") {
  (await cookies()).set(FLASH, JSON.stringify({ message, kind }), { maxAge: 8, path: "/" });
}

/** API hatasını kullanıcıya gösterilecek mesaja çevirir; beklenmeyen hataları yeniden fırlatır. */
async function run(fn: () => Promise<unknown>, ok?: string) {
  try {
    await fn();
    if (ok) await flash(ok);
  } catch (e) {
    if (e instanceof ApiError) await flash(e.message, "error");
    else throw e;
  }
  refresh();
}

export async function setDemoUser(formData: FormData) {
  (await cookies()).set(DEMO_USER, String(formData.get("userId")), { path: "/", maxAge: 60 * 60 * 24 * 30 });
  refresh();
}

export async function lockWeek() {
  await run(() => api.post("/api/weeks/current/lock"), "Tercihler kilitlendi; hub optimizasyon işleri kuyrukta.");
}

export async function transitionWeek(to: WeekStatus) {
  await run(() => api.post("/api/weeks/current/transition", { to }), `Hafta durumu: ${to}`);
}

export async function retryFailedJobs() {
  await run(() => api.post("/api/weeks/current/retry-failed"), "Başarısız işler yeniden kuyruğa alındı.");
}

export async function approveShortBatches() {
  await run(
    () => api.post("/api/weeks/current/batch-approval"),
    "Minimum parti istisnası onaylandı. Hafta artık mutfağa gönderilebilir.",
  );
}

export async function resetDemo() {
  await run(() => api.post("/api/demo/reset"), "Demo verisi sıfırlandı.");
}

export async function savePreferences(userId: string, formData: FormData) {
  const allergies = formData.getAll("allergy").map(String);
  const likes: Record<string, number> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("like-") && value !== "") likes[key.slice(5)] = Number(value);
  }
  await run(
    () =>
      api.put(`/api/users/${encodeURIComponent(userId)}/preferences`, {
        allergies,
        severe: formData.get("severe") === "on",
        consent: formData.get("consent") === "on",
        likes,
      }),
    "Tercihler kaydedildi.",
  );
}

export async function swapDish(userId: string, day: number, dishId: string) {
  await run(() => api.post("/api/weeks/current/swap", { userId, day, dishId }), "Yemek değiştirildi.");
}

export async function addWaitlistPin(lat: number, lng: number, name: string) {
  await run(() => api.post("/api/waitlist", { lat, lng, name }), "Bekleme listesine eklendi.");
}

export type MclpState = { result?: MclpResult; error?: string; k?: number; ring?: number };

export async function runMclp(_prev: MclpState, formData: FormData): Promise<MclpState> {
  const k = Number(formData.get("k") ?? 1);
  const ring = Number(formData.get("ring") ?? 4);
  try {
    const result = await api.post<MclpResult>(`/api/geo/mclp?k=${k}&ring=${ring}`);
    return { result, k, ring };
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message, k, ring };
    throw e;
  }
}
