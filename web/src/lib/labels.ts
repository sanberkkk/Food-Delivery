import type { WeekStatus } from "./types";

export const STATUS_LABEL: Record<WeekStatus, string> = {
  DRAFT: "Tercih penceresi",
  LOCKED: "Kilitlendi · hesaplanıyor",
  OPTIMIZED: "Menü hazır · değişim penceresi",
  CONFIRMED: "Mutfağa gitti",
  IN_PRODUCTION: "Üretimde",
  DELIVERED: "Teslim edildi",
};

export const REASON_LABEL: Record<string, string> = {
  ATANDI: "Hub'a atandı",
  KAPSAMA_DISI: "Hiçbir hub halkasında değil",
  CAPRAZ_BULASMA: "Ağır alerji: yakın hub bu alerjeni işliyor",
  KAPASITE_DOLU: "Hub kapasitesi dolu",
  BEKLEME_LISTESI: "Bekleme listesi",
  ODEME_UNPAID: "Ödeme alınamadı",
  ODEME_CANCELED: "Abonelik iptal",
  OPTIMIZER_NO_SAFE_DISH: "Güvenli yemek yok",
  OPTIMIZER_HUB_CROSS_CONTACT: "Çapraz bulaşma (optimizer)",
  OPTIMIZER_CAPACITY: "Kapasite (optimizer)",
};

export const ALLERGEN_SHORT: Record<string, string> = {
  gluten: "gluten",
  sut: "süt",
  yumurta: "yumurta",
  fistik: "fıstık",
  kabuklu_yemis: "kabuklu yemiş",
  susam: "susam",
  balik: "balık",
  kabuklu_deniz: "kabuklu deniz",
  kereviz: "kereviz",
  hardal: "hardal",
  soya: "soya",
  sulfit: "sülfit",
  aci_bakla: "acı bakla",
  yumusakca: "yumuşakça",
};

export function allergenText(list: string[]) {
  return list.length ? list.map((a) => ALLERGEN_SHORT[a] ?? a).join(", ") : "belirgin alerjen yok";
}
