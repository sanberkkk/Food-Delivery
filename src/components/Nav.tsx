import Link from "next/link";
import type { WeekStatus } from "@/lib/types";

const STATUS: Record<WeekStatus, string> = {
  DRAFT: "Tercih penceresi",
  LOCKED: "Kilitlendi",
  OPTIMIZED: "Menü hazır",
  CONFIRMED: "Mutfağa gitti",
  IN_PRODUCTION: "Üretimde",
  DELIVERED: "Teslim edildi",
};

const LINKS = [
  { href: "/", label: "Özet" },
  { href: "/harita", label: "H3 harita" },
  { href: "/tercihler", label: "Tercihler" },
  { href: "/menu", label: "Haftalık menü" },
  { href: "/mutfak", label: "Mutfak" },
];

export function Nav({ status }: { status: WeekStatus }) {
  return (
    <header className="sticky top-0 z-20 border-b border-[#e6d5c3] bg-[#f6efe4]/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[#b23a2f] text-sm font-semibold text-white">
            YK
          </span>
          <span>
            <span className="block font-[family-name:var(--font-display)] text-lg leading-none">
              YemekKapımda
            </span>
            <span className="text-xs tracking-wide text-[#7a6456]">
              Anadolu’dan ev yemeği aboneliği
            </span>
          </span>
        </Link>
        <nav className="flex flex-wrap gap-1 text-sm">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-full px-3 py-1.5 text-[#4a372c] hover:bg-[#efe2d2]"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <span className="rounded-full bg-[#efe2d2] px-3 py-1 text-xs font-medium text-[#6b7f3b]">
          {STATUS[status]}
        </span>
      </div>
    </header>
  );
}
