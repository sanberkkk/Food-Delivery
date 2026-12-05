import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiDown, Check, Pill, Ring, SlideLink, WeekStrip } from "@/components/ui";
import { auth, unwrap, v1, V1Error, type Schemas } from "@/lib/v1/client";

async function optional<T>(p: Promise<{ data?: T; error?: unknown; response: Response }>) {
  try {
    return { data: await unwrap(p) };
  } catch (e) {
    if (!(e instanceof V1Error)) throw e;
    if (e.status === 401) redirect("/cikis?expired=1");
    return { error: e };
  }
}

const shortDay = new Intl.DateTimeFormat("tr-TR", { weekday: "short", timeZone: "Europe/Istanbul" });
const monthYear = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "Europe/Istanbul" });
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());

export default async function UserHome() {
  const a = await auth();
  const [me, address] = await Promise.all([optional(v1.GET("/auth/me", a)), optional(v1.GET("/me/address", a))]);
  if (me.error && me.error.code === "API_DOWN") return <ApiDown error={me.error} />;
  const [prefs, subscription, order] = address.data
    ? await Promise.all([
        optional(v1.GET("/me/preferences", a)),
        optional(v1.GET("/me/subscription", a)),
        optional(v1.GET("/me/weeks/{weekId}/order", { ...a, params: { path: { weekId: "current" } } })),
      ])
    : [undefined, undefined, undefined];

  const items = order?.data?.items ?? [];
  const assigned = items.filter((i) => i.dish).length;
  const steps = [
    {
      n: 1,
      title: "Teslimat adresi",
      href: "/app/adres",
      done: Boolean(address.data),
      value: address.data ? <AddressSummary a={address.data} /> : "Haritadan adresini seç; sana en yakın mutfağı bulalım.",
      color: "bg-lime-strong",
    },
    {
      n: 2,
      title: "Alerji ve beğeniler",
      href: "/app/tercihler",
      done: Boolean(prefs?.data),
      disabled: !address.data,
      value: prefs?.data ? (
        <>
          {prefs.data.allergens.length ? `${prefs.data.allergens.length} alerjen` : "Alerji yok"} · {Object.keys(prefs.data.dishScores).length} yemek puanlandı
          {prefs.data.allergens.length > 0 && !prefs.data.consent && (
            <span className="ml-2">
              <Pill tone="warn">rıza yenilenmeli</Pill>
            </span>
          )}
        </>
      ) : (
        "Önce adresini gir."
      ),
      color: "bg-honey",
    },
    {
      n: 3,
      title: "Abonelik günleri",
      href: "/app/abonelik",
      done: subscription?.data?.status === "ACTIVE",
      disabled: !address.data,
      value: subscription?.data ? `${subscription.data.days.length} gün · günde ${subscription.data.mealsPerDay} öğün` : "Hangi hafta içi günler yemek gelsin.",
      color: "bg-tomato",
    },
    {
      n: 4,
      title: "Bu haftanın menüsü",
      href: "/app/hafta",
      done: assigned > 0,
      disabled: !address.data,
      value: order?.data ? `${assigned} atanmış öğün` : "Haftalık programını görüntüle.",
      color: "bg-sky",
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done && !s.disabled);
  const name = me.data?.email?.split("@")[0];

  return (
    <>
      <div className="animate-rise">
        <p className="text-sm text-muted">{me.data?.email}</p>
        <h1 className="mt-1 font-display text-5xl font-semibold tracking-tight capitalize md:text-6xl">Merhaba{name ? `, ${name}` : ""}</h1>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        {/* görseldeki yeşil "Goal" kartı */}
        <section className="flex flex-wrap items-center gap-8 rounded-[2.5rem] bg-lime-soft p-7">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm text-lime-ink">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-surface">
                <Check className="h-3 w-3" />
              </span>
              Başlangıç
            </p>
            <Ring value={doneCount} max={4}>
              <p className="font-display text-5xl font-semibold tracking-tight">{doneCount}/4</p>
              <p className="text-sm text-lime-ink">%{Math.round((doneCount / 4) * 100)}</p>
            </Ring>
          </div>
          <ul className="min-w-[220px] flex-1 space-y-4">
            {steps.map((s) => (
              <li key={s.n} className="flex items-center gap-3">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${s.done ? "bg-surface" : "bg-surface/60"}`}>
                  {s.done ? <Check className="h-4 w-4" /> : <span className={`h-2.5 w-2.5 rounded-full ${s.color}`} />}
                </span>
                <span>
                  <span className="block text-[15px] font-medium leading-tight">{s.title}</span>
                  <span className="block text-sm text-lime-ink">{s.done ? "tamam" : s.disabled ? "önce adres" : "bekliyor"}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-5">
          {items.length > 0 && (
            <WeekStrip
              title={monthYear.format(new Date(`${items[0].date}T12:00:00Z`))}
              days={items.map((i) => ({
                key: i.date,
                short: shortDay.format(new Date(`${i.date}T12:00:00Z`)),
                num: String(Number(i.date.slice(8))),
                selected: i.date === today,
                dim: i.scheduled === false,
                dot: Boolean(i.dish),
                href: "/app/hafta",
              }))}
            />
          )}
          {next ? (
            <section className="flex flex-1 flex-col justify-between gap-5 rounded-[2.5rem] bg-surface p-7">
              <div>
                <p className="text-sm text-muted">Sıradaki adım</p>
                <p className="mt-1 font-display text-3xl font-semibold tracking-tight">{next.title}</p>
              </div>
              <SlideLink href={next.href}>Devam et</SlideLink>
            </section>
          ) : (
            <section className="flex flex-1 flex-col justify-between gap-5 rounded-[2.5rem] bg-ink p-7 text-white">
              <p className="font-display text-3xl font-semibold tracking-tight">Her şey hazır. Afiyet olsun!</p>
              <SlideLink href="/app/hafta" tone="light">
                Bu haftanın menüsü
              </SlideLink>
            </section>
          )}
        </div>
      </div>

      <ol className="grid gap-4 md:grid-cols-2">
        {steps.map((s) => (
          <Step key={s.n} {...s} />
        ))}
      </ol>
    </>
  );
}

function AddressSummary({ a }: { a: Schemas["AddressResponse"] }) {
  return a.hubId ? (
    <>
      {a.neighborhood} · <strong className="font-medium">{a.hubName}</strong> mutfağından
    </>
  ) : (
    <>
      {a.neighborhood} · <Pill tone="warn">hizmet alanı dışında — bekleme listesi</Pill>
    </>
  );
}

function Step(props: { n: number; title: string; href: string; done?: boolean; disabled?: boolean; value: React.ReactNode; color: string }) {
  const body = (
    <div className="flex gap-4">
      <span className={`mt-1 h-12 w-1.5 shrink-0 rounded-full ${props.done ? props.color : "bg-line"}`} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted">Adım {props.n}</p>
          {props.done ? <Pill tone="ok">tamam</Pill> : <Pill tone="warn">bekliyor</Pill>}
        </div>
        <h2 className="mt-1 text-xl font-medium tracking-tight">{props.title}</h2>
        <p className="mt-1 text-sm text-ink-2">{props.value}</p>
      </div>
    </div>
  );
  const cls = "block rounded-3xl bg-surface p-6 transition";
  return (
    <li>
      {props.disabled ? (
        <div className={`${cls} opacity-50`}>{body}</div>
      ) : (
        <Link href={props.href} className={`${cls} hover:-translate-y-0.5 hover:shadow-[0_10px_30px_rgba(18,20,17,0.08)]`}>
          {body}
        </Link>
      )}
    </li>
  );
}
