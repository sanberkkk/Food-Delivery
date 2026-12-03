import Link from "next/link";
import { ApiDown, Pill } from "@/components/ui";
import { auth, unwrap, v1, V1Error, type Schemas } from "@/lib/v1/client";
import { redirect } from "next/navigation";

async function optional<T>(p: Promise<{ data?: T; error?: unknown; response: Response }>) {
  try {
    return { data: await unwrap(p) };
  } catch (e) {
    if (!(e instanceof V1Error)) throw e;
    if (e.status === 401) redirect("/cikis?expired=1");
    return { error: e };
  }
}

export default async function UserHome() {
  const a = await auth();
  const [me, address] = await Promise.all([optional(v1.GET("/auth/me", a)), optional(v1.GET("/me/address", a))]);
  if (me.error && me.error.code === "API_DOWN") return <ApiDown error={me.error} />;
  const [prefs, subscription, order] = address.data ? await Promise.all([
    optional(v1.GET("/me/preferences", a)),
    optional(v1.GET("/me/subscription", a)),
    optional(v1.GET("/me/weeks/{weekId}/order", { ...a, params: { path: { weekId: "current" } } })),
  ]) : [undefined, undefined, undefined];

  return (
    <>
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">Hoş geldiniz</h1>
        <p className="mt-1 text-[#5c4639]">{me.data?.email}</p>
      </div>
      <ol className="grid gap-4 md:grid-cols-2">
        <Step n={1} title="Teslimat adresi" href="/app/adres" done={Boolean(address.data)}>
          {address.data ? <AddressSummary a={address.data} /> : "Haritadan adresinizi seçin; size en yakın mutfağı bulalım."}
        </Step>
        <Step n={2} title="Alerji ve beğeniler" href="/app/tercihler" done={Boolean(prefs?.data)} disabled={!address.data}>
          {prefs?.data ? (
            <>
              {prefs.data.allergens.length ? `${prefs.data.allergens.length} alerjen` : "Alerji yok"} ·{" "}
              {Object.keys(prefs.data.dishScores).length} yemek puanlandı
              {prefs.data.allergens.length > 0 && !prefs.data.consent && (
                <span className="ml-2"><Pill tone="warn">rıza yenilenmeli</Pill></span>
              )}
            </>
          ) : (
            "Önce adresinizi girin."
          )}
        </Step>
        <Step n={3} title="Abonelik günleri" href="/app/abonelik" done={subscription?.data?.status === "ACTIVE"} disabled={!address.data}>
          {subscription?.data ? `${subscription.data.days.length} gün · Günde ${subscription.data.mealsPerDay} öğün` : "Hangi hafta içi günler yemek gelsin."}
        </Step>
        <Step n={4} title="Bu haftanın menüsü" href="/app/hafta" done={Boolean(order?.data?.items.some(item => item.dish))} disabled={!address.data}>
          {order?.data ? `${order.data.items.filter(item => item.dish).length} atanmış öğün · Haftalık program` : "Haftalık yemek programınızı görüntüleyin."}
        </Step>
      </ol>
    </>
  );
}

function AddressSummary({ a }: { a: Schemas["AddressResponse"] }) {
  return a.hubId ? (
    <>
      {a.neighborhood} · <strong>{a.hubName}</strong> mutfağından
    </>
  ) : (
    <>
      {a.neighborhood} · <Pill tone="warn">hizmet alanı dışında — bekleme listesi</Pill>
    </>
  );
}

function Step(props: { n: number; title: string; href: string; done?: boolean; soon?: boolean; disabled?: boolean; children: React.ReactNode }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs uppercase tracking-wide text-[#7a6456]">Adım {props.n}</p>
        {props.done ? <Pill tone="ok">tamam</Pill> : props.soon ? <Pill>yakında</Pill> : <Pill tone="warn">bekliyor</Pill>}
      </div>
      <h2 className="mt-1 font-[family-name:var(--font-display)] text-xl">{props.title}</h2>
      <p className="mt-2 text-sm text-[#5c4639]">{props.children}</p>
    </>
  );
  const cls = "block rounded-3xl bg-white p-5 ring-1 ring-[#e6d5c3]";
  return (
    <li>
      {props.disabled ? (
        <div className={`${cls} opacity-60`}>{body}</div>
      ) : (
        <Link href={props.href} className={`${cls} hover:ring-[#b23a2f]`}>
          {body}
        </Link>
      )}
    </li>
  );
}
