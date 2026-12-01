// Mevcut demo verisini (web/src/lib/seed.ts + catalog.ts) Spring Boot seed JSON'una çevirir.
// Çalıştırma: cd web && NODE_PATH=$PWD/node_modules npx tsx ../scripts/export-seed.ts
import { writeFileSync } from "fs";
import { ALLERGENS, DISHES, INGREDIENTS } from "./seed-source/catalog";
import { createSeedStore } from "./seed-source/seed";

const s = createSeedStore();
const out = {
  // Türk Gıda Kodeksi / AB 1169/2011 Ek II: 14 alerjenin tamamı (demo kataloğu 8 tanesini kullanıyordu)
  allergens: [
    ...ALLERGENS,
    { id: "kereviz", name: "Kereviz" },
    { id: "hardal", name: "Hardal" },
    { id: "soya", name: "Soya" },
    { id: "sulfit", name: "Kükürt dioksit / sülfit" },
    { id: "aci_bakla", name: "Acı bakla (lupin)" },
    { id: "yumusakca", name: "Yumuşakçalar" },
  ],
  ingredients: INGREDIENTS,
  dishes: DISHES.map(({ id, name, description, ingredientIds, region }) => ({ id, name, description, region, ingredientIds })),
  hubs: s.hubs.map((h) => ({
    id: h.id, name: h.name, neighborhood: h.neighborhood, lat: h.lat, lng: h.lng,
    dailyCapacity: h.capacityPortions, maxDailyDishes: h.maxVarieties, allergenFlags: h.allergenFlags,
  })),
  // Başvuran mutfaklar (MCLP adayları): bekleme listesi bölgelerine yakın gerçekçi Ankara noktaları
  hubCandidates: [
    { id: "cand-sincan", name: "Sincan Ev Mutfağı (başvuru)", neighborhood: "Sincan", lat: 39.9612, lng: 32.5801 },
    { id: "cand-etimesgut", name: "Etimesgut Lezzet Atölyesi (başvuru)", neighborhood: "Etimesgut", lat: 39.9485, lng: 32.6702 },
    { id: "cand-kecioren", name: "Keçiören Anne Eli (başvuru)", neighborhood: "Keçiören", lat: 39.9792, lng: 32.8648 },
    { id: "cand-mamak", name: "Mamak Mahalle Mutfağı (başvuru)", neighborhood: "Mamak", lat: 39.9318, lng: 32.9131 },
    { id: "cand-umitkoy", name: "Ümitköy Bahçe Mutfak (başvuru)", neighborhood: "Ümitköy", lat: 39.8912, lng: 32.7012 },
  ],
  users: s.users.map((u) => ({
    id: u.id, name: u.name, neighborhood: u.neighborhood, lat: u.lat, lng: u.lng,
    allergies: u.allergies, severeAllergy: u.severeAllergy, likes: u.likes,
    source: u.source === "waitlist" ? "WAITLIST" : "SUBSCRIBER",
  })),
};
writeFileSync("../api/src/main/resources/seed/ankara.json", JSON.stringify(out, null, 1));
console.log(`users=${out.users.length} hubs=${out.hubs.length} dishes=${out.dishes.length}`);
