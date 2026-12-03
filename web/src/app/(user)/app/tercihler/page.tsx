import { ApiDown, Panel } from "@/components/ui";
import { PreferencesForm } from "@/components/v1/PreferencesForm";
import { auth, load, v1 } from "@/lib/v1/client";

export default async function PreferencesPage() {
  const a = await auth();
  const [prefs, allergens, dishes, consent] = await Promise.all([
    load(v1.GET("/me/preferences", a)),
    load(v1.GET("/allergens", { cache: "no-store" })),
    load(v1.GET("/dishes", { cache: "no-store" })),
    load(v1.GET("/consents/health-data", { cache: "no-store" })),
  ]);
  for (const r of [prefs, allergens, dishes, consent]) {
    if (!r.ok) return <ApiDown error={r.error} />;
  }
  if (!prefs.ok || !allergens.ok || !dishes.ok || !consent.ok) return null;

  return (
    <>
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">Alerji ve beğeniler</h1>
        <p className="mt-1 max-w-2xl text-[#5c4639]">
          Alerjenler kesin kuraldır: işaretlediğiniz alerjeni içeren yemek size hiçbir koşulda gelmez. Beğeniler ise menüyü
          sizin zevkinize yaklaştırır.
        </p>
      </div>
      {!prefs.data.editable && (
        <Panel className="border-l-4 border-[#d4a054] py-4">
          <p className="text-sm">
            Bu haftanın tercih penceresi kapandı (cut-off). Değişiklikleri bir sonraki haftanın tercih penceresinde yapabilirsiniz.
          </p>
        </Panel>
      )}
      <PreferencesForm prefs={prefs.data} allergens={allergens.data} dishes={dishes.data} consent={consent.data} />
    </>
  );
}
