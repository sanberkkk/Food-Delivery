import { Wireframe } from "@/components/v1/RoleShell";

export default function WeekPage() {
  return (
    <Wireframe
      week={3}
      title="Bu hafta"
      blocks={[
        { label: "Durum şeridi", note: "DRAFT: cut-off’a kalan süre · LOCKED: hesaplanıyor · OPTIMIZED: değişim penceresi · DELIVERED: puan ver", wide: true },
        { label: "5 günlük kartlar", note: "Gün, atanan yemek, alerjen etiketleri (GET /me/weeks/{weekId}/order)." },
        { label: "Değiştir", note: "OPTIMIZED’da o günün güvenli alternatifleri (GET …/alternatives, PUT …/items/{date})." },
        { label: "Puan ver", note: "DELIVERED’da 1–5 (POST /me/feedback)." },
      ]}
    />
  );
}
