import type { AllergenId, Dish, Ingredient } from "./types";

export const ALLERGENS: { id: AllergenId; name: string }[] = [
  { id: "gluten", name: "Gluten" },
  { id: "sut", name: "Süt" },
  { id: "yumurta", name: "Yumurta" },
  { id: "fistik", name: "Fıstık" },
  { id: "kabuklu_yemis", name: "Kabuklu yemiş" },
  { id: "susam", name: "Susam" },
  { id: "balik", name: "Balık" },
  { id: "kabuklu_deniz", name: "Kabuklu deniz ürünü" },
];

export const INGREDIENTS: Ingredient[] = [
  { id: "un", name: "Un", allergens: ["gluten"] },
  { id: "yogurt", name: "Yoğurt", allergens: ["sut"] },
  { id: "sut", name: "Süt", allergens: ["sut"] },
  { id: "peynir", name: "Peynir", allergens: ["sut"] },
  { id: "yumurta", name: "Yumurta", allergens: ["yumurta"] },
  { id: "tahin", name: "Tahin", allergens: ["susam"] },
  { id: "ceviz", name: "Ceviz", allergens: ["kabuklu_yemis"] },
  { id: "fistik", name: "Antep fıstığı", allergens: ["fistik"] },
  { id: "nohut", name: "Nohut", allergens: [] },
  { id: "mercimek", name: "Mercimek", allergens: [] },
  { id: "kuru_fasulye", name: "Kuru fasulye", allergens: [] },
  { id: "patlican", name: "Patlıcan", allergens: [] },
  { id: "domates", name: "Domates", allergens: [] },
  { id: "sogan", name: "Soğan", allergens: [] },
  { id: "sarimsak", name: "Sarımsak", allergens: [] },
  { id: "kiyma", name: "Kıyma", allergens: [] },
  { id: "tavuk", name: "Tavuk", allergens: [] },
  { id: "pirinc", name: "Pirinç", allergens: [] },
  { id: "biber", name: "Biber", allergens: [] },
  { id: "zeytinyagi", name: "Zeytinyağı", allergens: [] },
  { id: "yaprak", name: "Asma yaprağı", allergens: [] },
  { id: "bamya", name: "Bamya", allergens: [] },
  { id: "ispanak", name: "Ispanak", allergens: [] },
  { id: "makarna", name: "Makarna", allergens: ["gluten"] },
  { id: "patates", name: "Patates", allergens: [] },
  { id: "kabak", name: "Kabak", allergens: [] },
  { id: "bulgur", name: "Bulgur", allergens: ["gluten"] },
  { id: "enginar", name: "Enginar", allergens: [] },
  { id: "lahana", name: "Lahana", allergens: [] },
  { id: "sehriye", name: "Şehriye", allergens: ["gluten"] },
  { id: "maydanoz", name: "Maydanoz", allergens: [] },
  { id: "havuc", name: "Havuç", allergens: [] },
  { id: "salca", name: "Salça", allergens: [] },
  { id: "tereyagi", name: "Tereyağı", allergens: ["sut"] },
];

export const DISHES: Dish[] = [
  {
    id: "kuru-fasulye",
    name: "Kuru fasulye",
    description: "Etsiz, ev usulü. Alerjen profili düşük, güvenli temel yemek.",
    ingredientIds: ["kuru_fasulye", "sogan", "domates", "zeytinyagi"],
    region: "Anadolu",
  },
  {
    id: "mercimek-corbasi",
    name: "Mercimek çorbası",
    description: "Unsuz tarifle, neredeyse herkese uygun.",
    ingredientIds: ["mercimek", "sogan", "sarimsak", "zeytinyagi"],
    region: "Anadolu",
  },
  {
    id: "imam-bayildi",
    name: "İmam bayıldı",
    description: "Zeytinyağlı patlıcan, süt ve gluten yok.",
    ingredientIds: ["patlican", "sogan", "domates", "sarimsak", "zeytinyagi"],
    region: "Ege / Anadolu",
  },
  {
    id: "nohut-yemegi",
    name: "Etli nohut",
    description: "Tok tutan ev yemeği.",
    ingredientIds: ["nohut", "kiyma", "sogan", "domates"],
    region: "İç Anadolu",
  },
  {
    id: "yaprak-sarma",
    name: "Zeytinyağlı yaprak sarma",
    description: "Pirinçli, yoğurtsuz servis.",
    ingredientIds: ["yaprak", "pirinc", "sogan", "zeytinyagi"],
    region: "Güneydoğu",
  },
  {
    id: "turlu",
    name: "Sebzeli türlü",
    description: "Mevsim sebzeleri, düşük alerjen.",
    ingredientIds: ["patlican", "kabak", "patates", "domates", "zeytinyagi"],
    region: "Anadolu",
  },
  {
    id: "ispanak",
    name: "Ispanak yemeği",
    description: "Sade ev usulü, yoğurtsuz.",
    ingredientIds: ["ispanak", "sogan", "pirinc", "zeytinyagi"],
    region: "Karadeniz / Anadolu",
  },
  {
    id: "bamya",
    name: "Bamya",
    description: "Ekşili ev bamyası.",
    ingredientIds: ["bamya", "domates", "sogan", "zeytinyagi"],
    region: "İç Anadolu",
  },
  {
    id: "manti",
    name: "Mantı",
    description: "Yoğurtlu. Gluten, süt ve yumurta içerir.",
    ingredientIds: ["un", "yumurta", "kiyma", "yogurt"],
    region: "Kayseri",
  },
  {
    id: "firin-makarna",
    name: "Fırın makarna",
    description: "Beşamel ve peynirli.",
    ingredientIds: ["makarna", "sut", "un", "peynir", "yumurta"],
    region: "Ev yemeği",
  },
  {
    id: "mucver",
    name: "Mücver",
    description: "Kabak kızartması, yumurtalı.",
    ingredientIds: ["kabak", "yumurta", "un", "peynir"],
    region: "Ege",
  },
  {
    id: "icli-kofte",
    name: "İçli köfte",
    description: "Bulgurlu, cevizli iç.",
    ingredientIds: ["bulgur", "kiyma", "ceviz", "sogan"],
    region: "Güneydoğu",
  },
  {
    id: "karniyarik",
    name: "Karnıyarık",
    description: "Kıymalı patlıcan.",
    ingredientIds: ["patlican", "kiyma", "sogan", "domates", "biber"],
    region: "Anadolu",
  },
  {
    id: "tavuk-sote",
    name: "Tavuk sote",
    description: "Biberli tavuk sote.",
    ingredientIds: ["tavuk", "biber", "sogan", "domates"],
    region: "Ev yemeği",
  },
  {
    id: "cilbir",
    name: "Çılbır",
    description: "Yoğurt ve yumurta.",
    ingredientIds: ["yumurta", "yogurt", "sarimsak"],
    region: "Anadolu",
  },
  {
    id: "bulgur-pilavi",
    name: "Domatesli bulgur pilavı",
    description: "Gluten içerir.",
    ingredientIds: ["bulgur", "domates", "sogan", "biber"],
    region: "Güneydoğu",
  },
  {
    id: "ezogelin",
    name: "Ezogelin çorbası",
    description: "Mercimek ve şehriye; gluten içerir.",
    ingredientIds: ["mercimek", "sehriye", "sogan", "salca", "sarimsak"],
    region: "Güneydoğu",
  },
  {
    id: "kisir",
    name: "Kısır",
    description: "Bulgurlu soğuk mezze.",
    ingredientIds: ["bulgur", "maydanoz", "domates", "sogan", "salca"],
    region: "Güneydoğu",
  },
  {
    id: "musakka",
    name: "Musakka",
    description: "Kıymalı patlıcan dizmesi.",
    ingredientIds: ["patlican", "kiyma", "sogan", "domates", "biber"],
    region: "Anadolu",
  },
  {
    id: "zeytinyagli-enginar",
    name: "Zeytinyağlı enginar",
    description: "Zeytinyağlı, süt ve gluten yok.",
    ingredientIds: ["enginar", "havuc", "sogan", "zeytinyagi"],
    region: "Ege",
  },
  {
    id: "mercimek-koftesi",
    name: "Mercimek köftesi",
    description: "Bulgur ve mercimek; gluten içerir.",
    ingredientIds: ["mercimek", "bulgur", "sogan", "salca", "maydanoz"],
    region: "Güneydoğu",
  },
  {
    id: "izmir-kofte",
    name: "İzmir köfte",
    description: "Fırında köfte ve patates.",
    ingredientIds: ["kiyma", "patates", "domates", "sogan", "biber"],
    region: "Ege",
  },
  {
    id: "kapuska",
    name: "Kapuska",
    description: "Lahana ve kıyma.",
    ingredientIds: ["lahana", "kiyma", "sogan", "salca"],
    region: "Karadeniz / Anadolu",
  },
  {
    id: "tas-kebabi",
    name: "Tas kebabı",
    description: "Sulu kıymalı ev yemeği.",
    ingredientIds: ["kiyma", "sogan", "domates", "havuc"],
    region: "Anadolu",
  },
  {
    id: "lahana-sarmasi",
    name: "Lahana sarması",
    description: "Pirinçli lahana dolması, yoğurtsuz.",
    ingredientIds: ["lahana", "pirinc", "sogan", "kiyma"],
    region: "Karadeniz",
  },
  {
    id: "sehriyeli-pilav",
    name: "Şehriyeli pilav",
    description: "Tereyağlı; süt ve gluten içerir.",
    ingredientIds: ["pirinc", "sehriye", "tereyagi"],
    region: "Ev yemeği",
  },
  {
    id: "coban-salatasi",
    name: "Çoban salatası",
    description: "Alerjen profili düşük soğuk yan.",
    ingredientIds: ["domates", "biber", "sogan", "maydanoz", "zeytinyagi"],
    region: "Akdeniz",
  },
  {
    id: "zeytinyagli-taze-fasulye",
    name: "Zeytinyağlı taze fasulye",
    description: "Etsiz zeytinyağlı.",
    ingredientIds: ["kuru_fasulye", "domates", "sogan", "zeytinyagi"],
    region: "Ege / Anadolu",
  },
  {
    id: "havuc-tarator",
    name: "Havuç tarator",
    description: "Yoğurtlu; süt içerir.",
    ingredientIds: ["havuc", "yogurt", "sarimsak", "ceviz"],
    region: "Anadolu",
  },
  {
    id: "menemen",
    name: "Menemen",
    description: "Domatesli yumurta.",
    ingredientIds: ["yumurta", "domates", "biber", "sogan"],
    region: "Ev yemeği",
  },
];

const ingredientMap = new Map(INGREDIENTS.map((item) => [item.id, item]));

export function dishAllergens(dish: Dish): AllergenId[] {
  const set = new Set<AllergenId>();
  for (const id of dish.ingredientIds) {
    const ingredient = ingredientMap.get(id);
    ingredient?.allergens.forEach((allergen) => set.add(allergen));
  }
  return [...set];
}

export function dishHasAllergen(dish: Dish, allergen: AllergenId) {
  return dishAllergens(dish).includes(allergen);
}
