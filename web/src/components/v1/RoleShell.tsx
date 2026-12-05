import { logout } from "@/lib/v1/actions";
import { Brand } from "./Brand";
import { NavLinks } from "./NavLinks";

export type NavLink = { href: string; label: string; soon?: boolean };

/** Rol ekranlarının ortak çerçevesi: kelime işareti, hap menü, çıkış. */
export function RoleShell({ title, links, children }: { title: string; links: NavLink[]; children: React.ReactNode }) {
  return (
    <>
      <header className="sticky top-0 z-20 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4">
          <Brand href={links[0]?.href ?? "/"} tag={title} />
          {/* Mobilde menü ikinci satırda tam genişlik ve yatay kaydırılabilir; masaüstünde ortada. */}
          <nav className="order-last flex w-full items-center gap-1 overflow-x-auto rounded-full bg-surface p-1 text-sm [scrollbar-width:none] md:order-none md:mx-auto md:w-auto">
            <NavLinks links={links} />
          </nav>
          <form action={logout} className="ml-auto md:ml-0">
            <button className="text-sm text-muted transition hover:text-ink">Çıkış</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 px-4 pb-16 pt-4">{children}</main>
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
        <h1 className="font-display text-4xl font-semibold tracking-tight">{title}</h1>
        <span className="rounded-full bg-surface-3 px-3 py-1 text-xs text-muted">Taslak · Hafta {week}</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {blocks.map((b) => (
          <div key={b.label} className={`rounded-3xl border-2 border-dashed border-line-strong p-5 text-sm text-muted ${b.wide ? "md:col-span-2" : ""}`}>
            <p className="font-medium text-ink-2">{b.label}</p>
            <p className="mt-1">{b.note}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
