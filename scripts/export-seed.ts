// Sentetik İstanbul verisini Spring Boot seed JSON'una çevirir.
// Çalıştırma (repo kökünden): npx --prefix web tsx scripts/export-seed.ts
import { writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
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
  // MCLP adayları: mevcut Kadıköy/Şişli halkalarının kapsamadığı Pendik–Kartal–Maltepe boşluğuna yakın
  hubCandidates: [
    { id: "cand-pendik", name: "Pendik Ev Mutfağı (başvuru)", neighborhood: "Pendik", lat: 40.8788, lng: 29.2338 },
    { id: "cand-kartal", name: "Kartal Lezzet Atölyesi (başvuru)", neighborhood: "Kartal", lat: 40.9118, lng: 29.1872 },
    { id: "cand-maltepe", name: "Maltepe Mahalle Mutfağı (başvuru)", neighborhood: "Maltepe", lat: 40.9362, lng: 29.1331 },
    { id: "cand-bakirkoy", name: "Bakırköy Anne Eli (başvuru)", neighborhood: "Bakırköy", lat: 40.9804, lng: 28.8726 },
    { id: "cand-atasehir", name: "Ataşehir Bahçe Mutfak (başvuru)", neighborhood: "Ataşehir", lat: 40.9841, lng: 29.1264 },
  ],
  users: s.users.map((u) => ({
    id: u.id, name: u.name, neighborhood: u.neighborhood, lat: u.lat, lng: u.lng,
    allergies: u.allergies, severeAllergy: u.severeAllergy, likes: u.likes,
    source: u.source === "waitlist" ? "WAITLIST" : "SUBSCRIBER",
  })),
};

const dest = join(dirname(fileURLToPath(import.meta.url)), "../api/src/main/resources/seed/istanbul.json");
writeFileSync(dest, JSON.stringify(out, null, 1));
console.log(`wrote ${dest} users=${out.users.length} hubs=${out.hubs.length} dishes=${out.dishes.length} candidates=${out.hubCandidates.length}`);
