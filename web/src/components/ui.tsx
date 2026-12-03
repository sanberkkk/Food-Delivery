import type { ReactNode } from "react";

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div>
      <h1 className="font-[family-name:var(--font-display)] text-3xl">{title}</h1>
      {children ? <div className="mt-2 max-w-3xl text-[#5c4639]">{children}</div> : null}
    </div>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-3xl bg-white p-6 ring-1 ring-[#e6d5c3] ${className}`}>{children}</section>;
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <article className="rounded-2xl bg-white p-4 ring-1 ring-[#e6d5c3]">
      <p className="text-xs uppercase tracking-wide text-[#7a6456]">{label}</p>
      <p className="mt-1 font-[family-name:var(--font-display)] text-2xl">{value}</p>
      {hint ? <p className="mt-1 text-xs text-[#7a6456]">{hint}</p> : null}
    </article>
  );
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "ok" | "warn" | "bad" }) {
  const tones = {
    neutral: "bg-[#efe2d2] text-[#4a372c]",
    ok: "bg-[#e3ead2] text-[#4c5c26]",
    warn: "bg-[#f6e3bf] text-[#7a5212]",
    bad: "bg-[#f3d3cf] text-[#8c2a21]",
  } as const;
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

/** API hatası kartı. Gerçek kesinti ile "veri bulunamadı" gibi hataları ayırır. */
export function ApiDown({ error }: { error: { status: number; code: string; message: string } }) {
  const down = error.code === "API_DOWN" || error.status >= 500;
  const missingDemoUser = error.code === "NOT_FOUND" && error.message.startsWith("kullanıcı");
  const title = down ? "Arka uç yanıt vermedi" : missingDemoUser ? "Seçili demo kullanıcı bulunamadı" : "İstek tamamlanamadı";
  return (
    <Panel className={`border-l-4 ${down ? "border-[#b23a2f]" : "border-[#d4a054]"}`}>
      <h2 className="font-[family-name:var(--font-display)] text-xl">{title}</h2>
      <p className="mt-2 text-sm text-[#5c4639]">
        {error.message} <span className="text-[#7a6456]">({error.code})</span>
      </p>
      {down && (
        <p className="mt-3 text-sm text-[#5c4639]">
          Tüm yığını başlatmak için depo kökünde <code className="rounded bg-[#f6efe4] px-1">docker compose up --build</code>{" "}
          çalıştırın; web arayüzü API’ye <code className="rounded bg-[#f6efe4] px-1">API_URL</code> üzerinden bağlanır.
        </p>
      )}
      {missingDemoUser && (
        <p className="mt-3 text-sm text-[#5c4639]">
          Tarayıcınız daha önce seçilmiş, artık veride olmayan bir kullanıcıyı hatırlıyor (seed değişmiş olabilir). Üstteki
          “Demo kullanıcı” listesinden birini seçip <strong>Seç</strong>’e basın.
        </p>
      )}
    </Panel>
  );
}
