import { STATUS_LABEL } from "@/lib/labels";
import type { WeekStatus } from "@/lib/types";
import { Brand } from "./v1/Brand";
import { NavLinks } from "./v1/NavLinks";

const LINKS = [
  { href: "/demo", label: "Özet" },
  { href: "/harita", label: "H3 harita" },
  { href: "/tercihler", label: "Tercihler" },
  { href: "/menu", label: "Haftalık menü" },
  { href: "/mutfak", label: "Mutfak" },
  { href: "/operasyon", label: "Operasyon" },
  { href: "/giris", label: "Giriş →" },
];

export function Nav({ status }: { status?: WeekStatus }) {
  return (
    <header className="sticky top-0 z-20 bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4">
        <Brand href="/demo" tag="demo" />
        <nav className="order-last flex w-full items-center gap-1 overflow-x-auto rounded-full bg-surface p-1 text-sm [scrollbar-width:none] lg:order-none lg:mx-auto lg:w-auto">
          <NavLinks links={LINKS} />
        </nav>
        <span className={`ml-auto rounded-full px-3 py-1.5 text-xs font-medium lg:ml-0 ${status ? "bg-lime-soft text-lime-ink" : "bg-tomato-soft text-tomato-ink"}`}>
          {status ? STATUS_LABEL[status] : "API kapalı"}
        </span>
      </div>
    </header>
  );
}
