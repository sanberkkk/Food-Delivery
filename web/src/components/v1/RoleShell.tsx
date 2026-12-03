import Link from "next/link";
import { logout } from "@/lib/v1/actions";

export type NavLink = { href: string; label: string; soon?: boolean };

/** Rol ekranlarının ortak çerçevesi: üst çubuk, menü, çıkış. */
export function RoleShell({ title, links, children }: { title: string; links: NavLink[]; children: React.ReactNode }) {
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-[#e6d5c3] bg-[#f6efe4]/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href={links[0]?.href ?? "/"} className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#b23a2f] text-sm font-semibold text-white">YK</span>
            <span>
              <span className="block font-[family-name:var(--font-display)] text-lg leading-none">YemekKapımda</span>
              <span className="text-xs tracking-wide text-[#7a6456]">{title}</span>
            </span>
          </Link>
          <nav className="flex flex-wrap items-center gap-1 text-sm">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-full px-3 py-1.5 text-[#4a372c] hover:bg-[#efe2d2]">
                {l.label}
                {l.soon && <span className="ml-1 text-[10px] uppercase text-[#a08b7c]">taslak</span>}
              </Link>
            ))}
            <form action={logout}>
              <button className="rounded-full px-3 py-1.5 text-[#7a6456] hover:bg-[#efe2d2]">Çıkış</button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">{children}</main>
    </>
  );
}

/**
 * Kaba tel çerçeve (wireframe): sonraki haftalarda yapılacak ekranın hangi bölümlerden oluşacağını gösterir.
 * Ekip gözden geçirmesi için; veri yok.
 */
export function Wireframe({ week, title, blocks }: { week: number; title: string; blocks: { label: string; note: string; wide?: boolean }[] }) {
  return (
    <section className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="font-[family-name:var(--font-display)] text-3xl">{title}</h1>
        <span className="rounded-full bg-[#efe2d2] px-3 py-1 text-xs text-[#7a6456]">Taslak · Hafta {week}</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {blocks.map((b) => (
          <div
            key={b.label}
            className={`rounded-2xl border-2 border-dashed border-[#d9c6b2] p-5 text-sm text-[#7a6456] ${b.wide ? "md:col-span-2" : ""}`}
          >
            <p className="font-medium text-[#4a372c]">{b.label}</p>
            <p className="mt-1">{b.note}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
