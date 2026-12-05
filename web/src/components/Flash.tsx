import { readFlash } from "@/lib/session";

export async function Flash() {
  const flash = await readFlash();
  if (!flash) return null;
  return (
    <div
      role="status"
      className={`mb-4 rounded-3xl px-4 py-2 text-sm ${
        flash.kind === "error" ? "bg-tomato-soft text-tomato-ink" : "bg-lime-soft text-lime-ink"
      }`}
    >
      {flash.message}
    </div>
  );
}
