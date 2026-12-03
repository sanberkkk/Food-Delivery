import "server-only";
import { cookies } from "next/headers";

export async function demoUserId(fallback = "user-selen"): Promise<string> {
  return (await cookies()).get("yk_demo_user")?.value ?? fallback;
}

export async function readFlash(): Promise<{ message: string; kind: "ok" | "error" } | null> {
  const raw = (await cookies()).get("yk_flash")?.value;
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
