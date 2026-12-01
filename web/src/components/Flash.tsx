import { readFlash } from "@/lib/session";

export async function Flash() {
  const flash = await readFlash();
  if (!flash) return null;
  return (
    <div
      role="status"
      className={`mb-4 rounded-2xl px-4 py-2 text-sm ${
        flash.kind === "error" ? "bg-[#f3d3cf] text-[#8c2a21]" : "bg-[#e3ead2] text-[#4c5c26]"
      }`}
    >
      {flash.message}
    </div>
  );
}
