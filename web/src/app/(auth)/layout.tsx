import Link from "next/link";
import { FloatChip, Plate } from "@/components/ui";
import { Brand } from "@/components/v1/Brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto grid min-h-screen max-w-6xl items-center gap-8 px-4 py-8 lg:grid-cols-[minmax(0,440px)_1fr]">
      <div className="animate-rise rounded-[2.5rem] bg-surface p-7 shadow-[0_20px_60px_rgba(18,20,17,0.08)] sm:p-9">
        <div className="mb-8 flex items-center justify-between">
          <Brand />
          <Link href="/" className="text-sm text-muted hover:text-ink">
            Ana sayfa
          </Link>
        </div>
        {children}
      </div>
      <aside className="relative hidden h-[640px] overflow-hidden rounded-[2.5rem] bg-sand lg:block" aria-hidden>
        <Plate className="absolute -right-24 top-24 w-[560px]" />
        <div className="absolute left-10 top-12 space-y-3">
          <p className="max-w-xs font-display text-4xl font-semibold leading-tight tracking-tight">Haftalık menün, senin tercihinle.</p>
        </div>
        <FloatChip className="absolute left-12 top-64">🌿 14 alerjen kontrolü</FloatChip>
        <FloatChip className="absolute bottom-24 left-24">Mahalle mutfağından</FloatChip>
        <FloatChip className="absolute bottom-12 right-16">Hafta içi her gün</FloatChip>
      </aside>
    </main>
  );
}
