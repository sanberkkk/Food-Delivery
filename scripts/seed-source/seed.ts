// Orijinal Next.js demosunun veri üreticisi (değiştirilmeden korunuyor). export-seed.ts bunu API seed JSON’una çevirir.
import { ALLERGENS, DISHES, INGREDIENTS } from "./catalog";
import { toCells } from "./h3";
import type { AllergenId, Hub, Store, User } from "./types";

const ANKARA_CLUSTERS = [
  { neighborhood: "Kızılay", lat: 39.9208, lng: 32.8541, n: 18 },
  { neighborhood: "Çankaya", lat: 39.905, lng: 32.868, n: 16 },
  { neighborhood: "Bahçelievler", lat: 39.928, lng: 32.826, n: 12 },
  { neighborhood: "Keçiören", lat: 39.978, lng: 32.866, n: 14 },
  { neighborhood: "Yenimahalle", lat: 39.966, lng: 32.811, n: 14 },
  { neighborhood: "Mamak", lat: 39.931, lng: 32.915, n: 10 },
  { neighborhood: "Ümitköy", lat: 39.89, lng: 32.7, n: 10 },
  { neighborhood: "Etimesgut", lat: 39.946, lng: 32.669, n: 10 },
  { neighborhood: "Sincan", lat: 39.959, lng: 32.576, n: 16 },
] as const;

const FIRST = [
  "Ayşe",
  "Mehmet",
  "Elif",
  "Can",
  "Zeynep",
  "Emre",
  "Hatice",
  "Burak",
  "Selin",
  "Oğuz",
  "Merve",
  "Deniz",
  "Fatma",
  "Yusuf",
  "Ceren",
];
const LAST = [
  "Demir",
  "Yılmaz",
  "Kaya",
  "Çelik",
  "Şahin",
  "Yıldız",
  "Aydın",
  "Öztürk",
  "Arslan",
  "Doğan",
];

function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rand: () => number, list: readonly T[]): T {
  return list[Math.floor(rand() * list.length)]!;
}

function jitter(rand: () => number, value: number, spread: number) {
  return value + (rand() - 0.5) * spread;
}

export function createSeedStore(): Store {
  const rand = mulberry32(20261115);
  const hubs: Hub[] = [
    {
      id: "hub-cankaya",
      name: "Çankaya Ev Mutfağı",
      neighborhood: "Çankaya",
      lat: 39.9092,
      lng: 32.8546,
      h3r8: toCells(39.9092, 32.8546).h3r8,
      capacityPortions: 90,
      maxVarieties: 4,
      allergenFlags: ["sut", "yumurta"],
    },
    {
      id: "hub-yenimahalle",
      name: "Yenimahalle Anadolu Mutfağı",
      neighborhood: "Yenimahalle",
      lat: 39.9701,
      lng: 32.8114,
      h3r8: toCells(39.9701, 32.8114).h3r8,
      capacityPortions: 80,
      maxVarieties: 4,
      allergenFlags: ["gluten", "susam"],
    },
  ];

  const namedStories: Partial<User>[] = [
    {
      id: "user-ayse",
      name: "Ayşe Demir",
      neighborhood: "Çankaya",
      lat: 39.907,
      lng: 32.86,
      allergies: ["sut"],
      severeAllergy: true,
      likes: { yogurt: 1, manti: 2, "kuru-fasulye": 5, "imam-bayildi": 5 },
      source: "subscriber",
    },
    {
      id: "user-mehmet",
      name: "Mehmet Kaya",
      neighborhood: "Yenimahalle",
      lat: 39.968,
      lng: 32.808,
      allergies: ["gluten"],
      severeAllergy: true,
      likes: { un: 1, bulgur: 1, "mercimek-corbasi": 5, "tavuk-sote": 4 },
      source: "subscriber",
    },
    {
      id: "user-elif",
      name: "Elif Yıldız",
      neighborhood: "Kızılay",
      lat: 39.921,
      lng: 32.855,
      allergies: [],
      severeAllergy: false,
      likes: { manti: 5, yogurt: 5, "icli-kofte": 4 },
      source: "subscriber",
    },
  ];

  const users: User[] = [];
  for (const story of namedStories) {
    const lat = story.lat!;
    const lng = story.lng!;
    users.push({
      id: story.id!,
      name: story.name!,
      neighborhood: story.neighborhood!,
      lat,
      lng,
      ...toCells(lat, lng),
      allergies: story.allergies as AllergenId[],
      severeAllergy: story.severeAllergy!,
      likes: story.likes as Record<string, number>,
      source: story.source as User["source"],
    });
  }

  let i = 0;
  for (const cluster of ANKARA_CLUSTERS) {
    for (let n = 0; n < cluster.n; n += 1) {
      const lat = jitter(rand, cluster.lat, 0.028);
      const lng = jitter(rand, cluster.lng, 0.04);
      const allergyRoll = rand();
      const allergies: AllergenId[] = [];
      if (allergyRoll > 0.82) allergies.push("sut");
      if (allergyRoll > 0.9) allergies.push("gluten");
      if (rand() > 0.93) allergies.push("yumurta");
      if (rand() > 0.97) allergies.push("kabuklu_yemis");

      const likes: Record<string, number> = {};
      for (const dish of DISHES) {
        if (rand() > 0.55) likes[dish.id] = 1 + Math.floor(rand() * 5);
      }
      for (const ingredient of ["yogurt", "kiyma", "patlican", "un", "ceviz"]) {
        if (rand() > 0.6) likes[ingredient] = 1 + Math.floor(rand() * 5);
      }

      users.push({
        id: `user-${i++}`,
        name: `${pick(rand, FIRST)} ${pick(rand, LAST)}`,
        neighborhood: cluster.neighborhood,
        lat,
        lng,
        ...toCells(lat, lng),
        allergies,
        severeAllergy: allergies.length > 0 && rand() > 0.55,
        likes,
        source: cluster.neighborhood === "Sincan" ? "waitlist" : "subscriber",
      });
    }
  }

  return {
    weekLabel: "15–21 Kasım 2026",
    status: "DRAFT",
    demoUserId: "user-ayse",
    allergens: ALLERGENS,
    ingredients: INGREDIENTS,
    dishes: DISHES,
    hubs,
    users,
    plan: null,
  };
}
