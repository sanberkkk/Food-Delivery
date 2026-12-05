import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/* ------------------------------------------------------------------ temel yapı taşları */

export function PageHead({ title, eyebrow, children }: { title: string; eyebrow?: string; children?: ReactNode }) {
  return (
    <div className="animate-rise">
      {eyebrow && <p className="mb-2 text-sm font-medium text-muted">{eyebrow}</p>}
      <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl">{title}</h1>
      {children ? <div className="mt-3 max-w-2xl text-ink-2">{children}</div> : null}
    </div>
  );
}

/** Abone başlangıç adımları için başlık: üstte 4 parçalı ilerleme (görseldeki onboarding çubuğu). */
export function StepHead({ step, total = 4, title, children }: { step: number; total?: number; title: string; children?: ReactNode }) {
  return (
    <div className="animate-rise max-w-3xl space-y-5">
      <div className="flex items-center gap-4">
        <div className="flex-1"><SegmentProgress total={total} done={step} label={`Adım ${step} / ${total}`} /></div>
        <span className="text-sm text-muted">{step}/{total}</span>
      </div>
      <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl">{title}</h1>
      {children ? <div className="text-ink-2">{children}</div> : null}
    </div>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-4xl bg-surface p-6 shadow-[0_1px_2px_rgba(18,20,17,0.04)] ${className}`}>{children}</section>;
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <article className="rounded-3xl bg-surface p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl font-semibold tracking-tight">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </article>
  );
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "ok" | "warn" | "bad" | "dark" }) {
  const tones = {
    neutral: "bg-surface-3 text-ink-2",
    ok: "bg-lime-soft text-lime-ink",
    warn: "bg-honey-soft text-honey-ink",
    bad: "bg-tomato-soft text-tomato-ink",
    dark: "bg-ink text-white",
  } as const;
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

/** Görseldeki "150 Kcal" gibi yüzen beyaz etiket. */
export function FloatChip({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-surface/95 px-3.5 py-1.5 text-sm font-medium shadow-[0_6px_20px_rgba(18,20,17,0.10)] backdrop-blur ${className}`}>
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ "Get started" kaydırma butonu */

function Arrows() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 7 5 5-5 5M13 7l5 5-5 5" />
    </svg>
  );
}

export function Check({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

const slideBase =
  "group relative flex h-16 w-full items-center rounded-full p-1.5 text-[15px] font-medium transition disabled:cursor-not-allowed disabled:opacity-50";
const slideTone = {
  dark: "bg-ink text-white",
  light: "bg-surface text-ink shadow-[0_8px_30px_rgba(18,20,17,0.12)]",
} as const;

function SlideInner({ children, pending, tone }: { children: ReactNode; pending?: boolean; tone: keyof typeof slideTone }) {
  return (
    <>
      <span className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full bg-lime text-ink transition-transform duration-300 group-hover:translate-x-1 group-enabled:group-active:translate-x-2">
        {pending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink border-t-transparent" /> : <Arrows />}
      </span>
      <span className="flex-1 px-3 text-center">{children}</span>
      <span
        className={`grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full ${
          tone === "dark" ? "bg-surface text-ink ring-1 ring-white/30" : "bg-surface-3 text-ink"
        }`}
      >
        <Check className="h-5 w-5" />
      </span>
    </>
  );
}

/** Görseldeki ana eylem butonu: solda limon »», ortada metin, sağda onay. Form gönderimi için. */
export function SlideButton({
  children,
  pending,
  tone = "dark",
  className = "",
  ...rest
}: ComponentProps<"button"> & { pending?: boolean; tone?: keyof typeof slideTone }) {
  return (
    <button {...rest} className={`${slideBase} ${slideTone[tone]} ${className}`}>
      <SlideInner pending={pending} tone={tone}>
        {children}
      </SlideInner>
    </button>
  );
}

/** Aynı görünüm, bağlantı olarak. */
export function SlideLink({ href, children, tone = "dark", className = "" }: { href: string; children: ReactNode; tone?: keyof typeof slideTone; className?: string }) {
  return (
    <Link href={href} className={`${slideBase} ${slideTone[tone]} ${className}`}>
      <SlideInner tone={tone}>{children}</SlideInner>
    </Link>
  );
}

/** İkincil küçük buton. */
export function PillButton({ className = "", tone = "dark", ...rest }: ComponentProps<"button"> & { tone?: "dark" | "lime" | "ghost" }) {
  const tones = {
    dark: "bg-ink text-white hover:bg-ink-2",
    lime: "bg-lime text-ink hover:bg-lime-strong",
    ghost: "bg-surface-3 text-ink hover:bg-line",
  } as const;
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${tones[tone]} ${className}`}
    />
  );
}

/* ------------------------------------------------------------------ ilerleme göstergeleri */

/** Üstteki ince parçalı ilerleme çubuğu (onboarding adımları). */
export function SegmentProgress({ total, done, label }: { total: number; done: number; label?: string }) {
  return (
    <div className="flex items-center gap-2" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={label ?? "İlerleme"}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-1 flex-1 rounded-full ${i < done ? "bg-ink" : "bg-line"}`} />
      ))}
    </div>
  );
}

/** Halka grafik (görseldeki "670 · 43%"). */
export function Ring({ value, max, children, size = 168 }: { value: number; max: number; children?: ReactNode; size?: number }) {
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const r = 42;
  const c = 2 * Math.PI * r;
  // Görseldeki gibi alt kısmı açık yay: çevrenin %75'i kullanılır.
  const arc = c * 0.75;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-[225deg]" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="white" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${arc} ${c}`} />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--color-lime-strong)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${arc * pct} ${c}`}
          className="transition-[stroke-dasharray] duration-700"
        />
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}

/** Dikey renkli çubuklu değer satırı (görseldeki "105g Proteins"). */
export function BarStat({ value, label, color = "lime" }: { value: ReactNode; label: string; color?: "lime" | "honey" | "tomato" | "sky" | "ink" }) {
  const colors = { lime: "bg-lime-strong", honey: "bg-honey", tomato: "bg-tomato", sky: "bg-sky", ink: "bg-ink" } as const;
  return (
    <div className="flex items-center gap-3">
      <span className={`h-10 w-1.5 rounded-full ${colors[color]}`} />
      <span className="font-display text-3xl font-semibold tracking-tight">{value}</span>
      <span className="self-end pb-1 text-sm text-muted">{label}</span>
    </div>
  );
}

/** Takvim şeridi: seçili gün siyah hap (görseldeki "W 14"). */
export function WeekStrip({
  title,
  days,
}: {
  title: string;
  days: { key: string; short: string; num: string; href?: string; selected?: boolean; dim?: boolean; dot?: boolean }[];
}) {
  return (
    <div className="rounded-4xl bg-surface p-5">
      <p className="mb-3 text-lg font-medium">{title}</p>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
        {days.map((d) => {
          const body = (
            <span
              className={`flex flex-col items-center gap-2 rounded-full py-3 transition ${
                d.selected ? "bg-ink text-white" : d.dim ? "text-line-strong" : "text-ink hover:bg-surface-3"
              }`}
            >
              <span className={`text-xs ${d.selected ? "text-white/70" : "text-muted"}`}>{d.short}</span>
              <span className="text-lg font-medium">{d.num}</span>
              <span className={`h-1.5 w-1.5 rounded-full ${d.dot ? (d.selected ? "bg-lime" : "bg-lime-strong") : "bg-transparent"}`} />
            </span>
          );
          return d.href ? (
            <Link key={d.key} href={d.href} aria-current={d.selected ? "page" : undefined}>
              {body}
            </Link>
          ) : (
            <div key={d.key} aria-current={d.selected ? "date" : undefined}>
              {body}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ illüstrasyon */

/**
 * Üstten görünüm bir tabak: yeşillik, domates, biber, bulgur. Fotoğraf yerine kullanılır; projeye gerçek
 * yemek fotoğrafı eklenirse yerine <img> konabilir.
 */
export function Plate({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 400" className={className} role="img" aria-label="Ev yemeği tabağı">
      <defs>
        <radialGradient id="plate" cx="45%" cy="40%" r="60%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#eceee8" />
        </radialGradient>
        <radialGradient id="rice" cx="50%" cy="40%" r="60%">
          <stop offset="0" stopColor="#fff8e6" />
          <stop offset="1" stopColor="#efdcae" />
        </radialGradient>
        <radialGradient id="stew" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#f0855f" />
          <stop offset="1" stopColor="#b8432d" />
        </radialGradient>
        <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="14" stdDeviation="16" floodColor="#121411" floodOpacity="0.14" />
        </filter>
      </defs>
      <circle cx="200" cy="200" r="182" fill="url(#plate)" filter="url(#soft)" />
      <circle cx="200" cy="200" r="150" fill="none" stroke="#e4e6e0" strokeWidth="2" />
      {/* pilav */}
      <path d="M118 150c22-40 92-52 124-22 26 24 10 70-34 82-48 13-112-14-90-60z" fill="url(#rice)" />
      {[...Array(26)].map((_, i) => (
        <ellipse key={i} cx={130 + ((i * 37) % 120)} cy={140 + ((i * 23) % 62)} rx="5" ry="2.2" fill="#e6cf95" transform={`rotate(${(i * 47) % 180} ${130 + ((i * 37) % 120)} ${140 + ((i * 23) % 62)})`} />
      ))}
      {/* yahni */}
      <path d="M210 205c40-18 98-4 104 40 6 40-40 70-84 62-46-8-62-84-20-102z" fill="url(#stew)" />
      <circle cx="250" cy="240" r="13" fill="#7e2a1b" opacity=".55" />
      <circle cx="282" cy="262" r="10" fill="#7e2a1b" opacity=".5" />
      <circle cx="240" cy="276" r="8" fill="#f6b48c" opacity=".7" />
      {/* yeşillik */}
      {[
        [126, 250, 0],
        [150, 280, 40],
        [118, 290, -30],
        [176, 300, 70],
        [140, 316, 10],
      ].map(([x, y, r], i) => (
        <path key={i} d={`M${x} ${y}c10-26 40-30 46-8-14 18-34 20-46 8z`} fill={i % 2 ? "#9bcb3a" : "#6fa625"} transform={`rotate(${r} ${x} ${y})`} />
      ))}
      {/* domates dilimleri */}
      <circle cx="292" cy="148" r="26" fill="#e2624c" />
      <circle cx="292" cy="148" r="18" fill="#f08b74" />
      <circle cx="286" cy="142" r="3" fill="#fde1c8" />
      <circle cx="298" cy="154" r="3" fill="#fde1c8" />
      <circle cx="252" cy="122" r="20" fill="#e2624c" />
      <circle cx="252" cy="122" r="13" fill="#f08b74" />
      {/* biber */}
      <path d="M300 300c18-10 36 2 30 20-6 18-30 22-38 6-4-8 0-20 8-26z" fill="#f2c84b" />
      <path d="M318 296c2-8 8-12 14-12" stroke="#6fa625" strokeWidth="5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/* ------------------------------------------------------------------ hata kartı */

/** API hatası kartı. Gerçek kesinti ile "veri bulunamadı" gibi hataları ayırır. */
export function ApiDown({ error }: { error: { status: number; code: string; message: string } }) {
  const down = error.code === "API_DOWN" || error.status >= 500;
  const missingDemoUser = error.code === "NOT_FOUND" && error.message.startsWith("kullanıcı");
  const title = down ? "Arka uç yanıt vermedi" : missingDemoUser ? "Seçili demo kullanıcı bulunamadı" : "İstek tamamlanamadı";
  return (
    <Panel className={down ? "bg-tomato-soft" : "bg-honey-soft"}>
      <h2 className="font-display text-2xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-2 text-sm text-ink-2">
        {error.message} <span className="text-muted">({error.code})</span>
      </p>
      {down && (
        <p className="mt-3 text-sm text-ink-2">
          Tüm yığını başlatmak için depo kökünde <code className="rounded-md bg-surface px-1.5 py-0.5">docker compose up --build</code>{" "}
          çalıştırın; web arayüzü API’ye <code className="rounded-md bg-surface px-1.5 py-0.5">API_URL</code> üzerinden bağlanır.
        </p>
      )}
      {missingDemoUser && (
        <p className="mt-3 text-sm text-ink-2">
          Tarayıcınız daha önce seçilmiş, artık veride olmayan bir kullanıcıyı hatırlıyor (seed değişmiş olabilir). Üstteki
          “Demo kullanıcı” listesinden birini seçip <strong>Seç</strong>’e basın.
        </p>
      )}
    </Panel>
  );
}
