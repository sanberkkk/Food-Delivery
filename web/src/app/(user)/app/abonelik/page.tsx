import { ApiDown, PageHead, Panel } from "@/components/ui";
import { SubscriptionForm } from "@/components/v1/SubscriptionForm";
import { auth, load, v1 } from "@/lib/v1/client";

export default async function SubscriptionPage() {
  const result = await load(v1.GET("/me/subscription", await auth()));
  if (!result.ok) return <ApiDown error={result.error} />;

  return (
    <>
      <PageHead title="Abonelik günleri">
        Hafta içi hangi günlerde yemek almak istediğinizi seçin. Her seçili gün için bir öğün planlanır.
      </PageHead>
      {!result.data.editable && (
        <Panel className="border-l-4 border-[#d4a054] py-4">
          <p className="text-sm">Bu haftanın siparişleri kilitlendi. Takviminizi bir sonraki tercih penceresinde değiştirebilirsiniz.</p>
        </Panel>
      )}
      <SubscriptionForm subscription={result.data} />
    </>
  );
}
