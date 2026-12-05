import { ApiDown, Panel, StepHead } from "@/components/ui";
import { SubscriptionForm } from "@/components/v1/SubscriptionForm";
import { auth, load, v1 } from "@/lib/v1/client";

export default async function SubscriptionPage() {
  const result = await load(v1.GET("/me/subscription", await auth()));
  if (!result.ok) return <ApiDown error={result.error} />;

  return (
    <>
      <StepHead step={3} title="Abonelik günlerin">
        Hafta içi hangi günlerde yemek istediğini seç. Her seçili gün için bir öğün planlanır.
      </StepHead>
      {!result.data.editable && (
        <Panel className="bg-honey-soft py-4">
          <p className="text-sm">Bu haftanın siparişleri kilitlendi. Takviminizi bir sonraki tercih penceresinde değiştirebilirsiniz.</p>
        </Panel>
      )}
      <SubscriptionForm subscription={result.data} />
    </>
  );
}
