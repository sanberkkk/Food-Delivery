"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavLink } from "./RoleShell";

/** Aktif sayfa siyah hap olarak görünür. */
export function NavLinks({ links }: { links: NavLink[] }) {
  const path = usePathname();
  // En uzun eşleşen bağlantı aktiftir (/app/hafta açıkken /app değil).
  const active = links
    .filter((l) => path === l.href || path.startsWith(l.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <>
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={l.href === active ? "page" : undefined}
          className={`whitespace-nowrap rounded-full px-4 py-2 text-sm transition ${
            l.href === active ? "bg-ink text-white" : "text-ink-2 hover:bg-surface-3"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </>
  );
}
