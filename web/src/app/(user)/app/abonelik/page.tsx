import { Wireframe } from "@/components/v1/RoleShell";

export default function SubscriptionPage() {
  return (
    <Wireframe
      week={3}
      title="Abonelik günleri"
      blocks={[
        { label: "Gün seçimi", note: "Pzt–Cum onay kutuları (GET/PUT /me/subscription). Hafta DRAFT değilse kilitli." },
        { label: "Durum", note: "ACTIVE / UNPAID / CANCELED rozeti (yalnızca okunur)." },
        { label: "Bilgi", note: "Değişiklik bu haftanın cut-off’una kadar geçerli; sonrası gelecek haftaya.", wide: true },
      ]}
    />
  );
}
