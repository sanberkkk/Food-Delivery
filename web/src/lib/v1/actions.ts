"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth, unwrap, v1, V1Error, type Schemas } from "./client";
import { clearSession, HOME_BY_ROLE, setSession, type Role } from "./session";

export type FormState = { error?: string; ok?: string; fields?: Record<string, string> };

/** Yalnızca sitenin kendi sayfalarına geri dön (açık yönlendirme açığına karşı). */
function safeNext(next: FormDataEntryValue | null, role: Role): string {
  const n = typeof next === "string" ? next : "";
  const home = HOME_BY_ROLE[role];
  return n.startsWith(home) && !n.startsWith("//") ? n : home;
}

function message(e: unknown): string {
  if (e instanceof V1Error) return e.message;
  throw e;
}

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "");
  let target: string;
  try {
    const t = await unwrap(v1.POST("/auth/login", { body: { email, password: String(form.get("password") ?? "") } }));
    await setSession(t.accessToken, t.role, t.expiresIn);
    target = safeNext(form.get("next"), t.role);
  } catch (e) {
    return { error: message(e), fields: { email } };
  }
  redirect(target);
}

export async function register(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "");
  const displayName = String(form.get("displayName") ?? "");
  const password = String(form.get("password") ?? "");
  if (password !== String(form.get("password2") ?? "")) {
    return { error: "Şifreler aynı değil", fields: { email, displayName } };
  }
  try {
    const t = await unwrap(v1.POST("/auth/register", { body: { email, password, displayName: displayName || undefined } }));
    await setSession(t.accessToken, t.role, t.expiresIn);
  } catch (e) {
    return { error: message(e), fields: { email, displayName } };
  }
  // Yeni kullanıcı önce teslimat adresini seçer.
  redirect("/app/adres");
}

export async function logout() {
  await clearSession();
  redirect("/giris");
}

export type AddressResult = { address?: Schemas["AddressResponse"]; error?: string };

export async function saveAddress(lat: number, lng: number, neighborhood?: string): Promise<AddressResult> {
  try {
    const address = await unwrap(
      v1.PUT("/me/address", { ...(await auth()), body: { lat, lng, neighborhood: neighborhood || undefined } }),
    );
    return { address };
  } catch (e) {
    if (e instanceof V1Error && e.status === 401) redirect("/cikis?expired=1");
    return { error: message(e) };
  }
}

export async function savePreferences(_prev: FormState, form: FormData): Promise<FormState> {
  const allergens = form.getAll("allergen").map(String);
  const dishScores: Record<string, number> = {};
  for (const [key, value] of form.entries()) {
    if (key.startsWith("score-") && value !== "") dishScores[key.slice(6)] = Number(value);
  }
  const consent = form.get("consent") === "on";
  try {
    await unwrap(
      v1.PUT("/me/preferences", {
        ...(await auth()),
        body: {
          allergens,
          severeAllergy: form.get("severe") === "on",
          consent,
          consentVersion: consent ? String(form.get("consentVersion") ?? "") : undefined,
          dishScores,
        },
      }),
    );
  } catch (e) {
    if (e instanceof V1Error && e.status === 401) redirect("/cikis?expired=1");
    return { error: message(e) };
  }
  // Kayıt başarılı: sıradaki adıma (abonelik günleri) geç.
  revalidatePath("/app", "layout");
  redirect("/app/abonelik");
}

export async function saveSubscription(_prev: FormState, form: FormData): Promise<FormState> {
  const weekdays = ["MON", "TUE", "WED", "THU", "FRI"] as const;
  const selected = form.getAll("day").map(String);
  const days = weekdays.filter((day) => selected.includes(day));
  if (days.length === 0 || days.length !== selected.length) {
    return { error: "En az bir geçerli hafta içi gün seçin." };
  }
  try {
    await unwrap(v1.PUT("/me/subscription", {
      ...(await auth()),
      body: { days, mealsPerDay: 1 },
    }));
  } catch (e) {
    if (e instanceof V1Error && e.status === 401) redirect("/cikis?expired=1");
    if (e instanceof V1Error && e.code === "ADDRESS_REQUIRED") redirect("/app/adres");
    return { error: message(e) };
  }
  // Kayıt başarılı: sıradaki adıma (bu haftanın menüsü) geç. redirect try dışında olmalı, yoksa catch yakalar.
  revalidatePath("/app", "layout");
  redirect("/app/hafta");
}

export async function swapDish(_prev: FormState, form: FormData): Promise<FormState> {
  const weekId = String(form.get("weekId") ?? "");
  const date = String(form.get("date") ?? "");
  const dishId = String(form.get("dishId") ?? "");
  if (!dishId) return { error: "Bir yemek seçin." };
  try {
    await unwrap(v1.PUT("/me/weeks/{weekId}/order/items/{date}", {
      ...(await auth()), params: { path: { weekId, date } }, body: { dishId },
    }));
  } catch (e) {
    if (e instanceof V1Error && e.status === 401) redirect("/cikis?expired=1");
    return { error: message(e) };
  }
  revalidatePath("/app/hafta");
  return { ok: "Yemeğiniz değiştirildi." };
}

export async function adminCommand(_prev: FormState, form: FormData): Promise<FormState> {
  const { sendAdminCommand } = await import("./admin");
  try {
    await sendAdminCommand(String(form.get("weekId") ?? ""), String(form.get("operation") ?? ""));
  } catch (e) {
    if (e instanceof V1Error && e.status === 401) redirect("/cikis?expired=1");
    return { error: message(e) };
  }
  revalidatePath("/admin");
  return { ok: "İşlem tamamlandı." };
}

export async function resetDemoAction(): Promise<void> {
  const { resetDemo } = await import("./admin");
  try {
    await resetDemo();
  } catch (e) {
    if (e instanceof V1Error && e.status === 401) redirect("/cikis?expired=1");
    redirect("/admin?reset=error");
  }
  revalidatePath("/admin");
  redirect("/admin");
}

export async function kitchenCommand(_prev: FormState, form: FormData): Promise<FormState> {
  const hubId = String(form.get("hubId") ?? "");
  const date = String(form.get("date") ?? "");
  const operation = String(form.get("operation") ?? "");
  if (operation !== "start" && operation !== "deliver") return { error: "Geçersiz işlem." };
  try {
    const opts = { ...(await auth()), params: { path: { hubId, date } } };
    if (operation === "start") await unwrap(v1.POST("/kitchen/hubs/{hubId}/production/{date}/start", opts));
    else await unwrap(v1.POST("/kitchen/hubs/{hubId}/production/{date}/deliver", opts));
  } catch (e) {
    if (e instanceof V1Error && e.status === 401) redirect("/cikis?expired=1");
    return { error: message(e) };
  }
  revalidatePath("/kitchen");
  revalidatePath("/admin");
  return { ok: "Üretim durumu güncellendi." };
}

export async function saveFeedback(_prev: FormState, form: FormData): Promise<FormState> {
  const orderItemId = String(form.get("orderItemId") ?? "");
  const score = Number(form.get("score"));
  if (!orderItemId || !Number.isInteger(score) || score < 1 || score > 5) {
    return { error: "1 ile 5 arasında bir puan seçin." };
  }
  try {
    await unwrap(v1.POST("/me/feedback", { ...(await auth()), body: { orderItemId, score } }));
  } catch (e) {
    if (e instanceof V1Error && e.status === 401) redirect("/cikis?expired=1");
    return { error: message(e) };
  }
  revalidatePath("/app/hafta");
  return { ok: "Puanınız kaydedildi." };
}
