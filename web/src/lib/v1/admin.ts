import "server-only";
import { auth, load, unwrap } from "./client";
import type { CurrentWeek, SystemInfo, MapData, KitchenHub } from "@/lib/types";

export type AdminDashboard = {
  planning: CurrentWeek;
  system: SystemInfo;
  map: MapData;
  kitchens: KitchenHub[];
  productionDays: { hubId: string; date: string; status: string; portions: number }[];
};
const base = process.env.API_V1_URL ?? `${process.env.API_URL ?? "http://localhost:8080"}/api/v1`;
async function request<T>(path: string, body?: object) {
  const options = await auth();
  const response = await fetch(`${base}${path}`, { ...options, method: body ? "POST" : "GET", headers: { ...options.headers, "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  if (response.status === 204) return { data: undefined as T, response };
  const json = await response.json();
  return response.ok ? { data: json as T, response } : { error: json, response };
}
export type HeatCell = { cell: string; count: number };
export async function loadDashboard() { return load(request<AdminDashboard>("/admin/dashboard")); }
export async function loadHeatmap(res: 7 | 8) { return load(request<HeatCell[]>(`/admin/heatmap?res=${res}`)); }
export async function sendAdminCommand(weekId: string, operation: string) { return unwrap(request<{ ok: boolean }>("/admin/dashboard/command", { weekId, operation })); }
export async function resetDemo() { return unwrap(request<void>("/admin/demo/reset", {})); }
