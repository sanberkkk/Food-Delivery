import { Wireframe } from "@/components/v1/RoleShell";

export default function KitchenPage() {
  return (
    <Wireframe
      week={4}
      title="Günlük üretim"
      blocks={[
        { label: "Gün seçici", note: "Haftanın 5 günü; bugün varsayılan." },
        { label: "Durum ve butonlar", note: "CONFIRMED → “Üretime başla” · IN_PRODUCTION → “Teslim edildi”." },
        { label: "Üretim listesi", note: "Yemek · porsiyon · alerjen etiketleri · kapasite doluluk çubuğu (GET /kitchen/hubs/{hubId}/production).", wide: true },
        { label: "Mutfak bayrakları", note: "Bu mutfakta işlenen alerjenler (ağır alerjililer bu yüzden başka hub’a gider)." },
        { label: "Yazdır", note: "Etiket/paket listesi çıktısı (Hafta 5, isteğe bağlı)." },
      ]}
    />
  );
}
