// Orijinal Next.js demosunun veri üreticisi (değiştirilmeden korunuyor). export-seed.ts bunu API seed JSON’una çevirir.
import { ALLERGENS, DISHES, INGREDIENTS } from "./catalog";
import { toCells } from "./h3";
import type { AllergenId, Hub, Store, User } from "./types";

/** İstanbul talep kümeleri (~197 sentetik + 3 hikâye kullanıcı = 200). Pendik = kapsama boşluğu / bekleme listesi. */
const ISTANBUL_CLUSTERS = [
  { neighborhood: "Kadıköy", lat: 40.9903, lng: 29.029, n: 28 },
  { neighborhood: "Üsküdar", lat: 41.0235, lng: 29.0158, n: 22 },
  { neighborhood: "Beşiktaş", lat: 41.0422, lng: 29.0083, n: 18 },
  { neighborhood: "Şişli", lat: 41.0602, lng: 28.9878, n: 24 },
  { neighborhood: "Bakırköy", lat: 40.9819, lng: 28.8778, n: 16 },
  { neighborhood: "Ataşehir", lat: 40.9833, lng: 29.1278, n: 18 },
  { neighborhood: "Ümraniye", lat: 41.0165, lng: 29.0969, n: 18 },
  { neighborhood: "Maltepe", lat: 40.9356, lng: 29.1314, n: 16 },
  { neighborhood: "Kartal", lat: 40.9109, lng: 29.189, n: 14 },
  { neighborhood: "Pendik", lat: 40.8775, lng: 29.251, n: 23 },
] as const;

const WAITLIST_NEIGHBORHOOD = "Pendik";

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
      id: "hub-kadikoy",
      name: "Kadıköy Ev Mutfağı",
      neighborhood: "Kadıköy",
      lat: 40.9903,
      lng: 29.029,
      h3r8: toCells(40.9903, 29.029).h3r8,
      capacityPortions: 120,
      maxVarieties: 4,
      allergenFlags: ["sut", "yumurta"],
    },
    {
      id: "hub-sisli",
      name: "Şişli Anadolu Mutfağı",
      neighborhood: "Şişli",
      lat: 41.0602,
      lng: 28.9878,
      h3r8: toCells(41.0602, 28.9878).h3r8,
      capacityPortions: 110,
      maxVarieties: 4,
      allergenFlags: ["gluten", "susam"],
    },
  ];

  const namedStories: Partial<User>[] = [
    {
      id: "user-ayse",
      name: "Ayşe Demir",
      neighborhood: "Kadıköy",
      lat: 40.9885,
      lng: 29.0312,
      allergies: ["sut"],
      severeAllergy: true,
      likes: { yogurt: 1, manti: 2, "kuru-fasulye": 5, "imam-bayildi": 5 },
      source: "subscriber",
    },
    {
      id: "user-mehmet",
      name: "Mehmet Kaya",
      neighborhood: "Şişli",
      lat: 41.0588,
      lng: 28.9861,
      allergies: ["gluten"],
      severeAllergy: true,
      likes: { un: 1, bulgur: 1, "mercimek-corbasi": 5, "tavuk-sote": 4 },
      source: "subscriber",
    },
    {
      id: "user-elif",
      name: "Elif Yıldız",
      neighborhood: "Beşiktaş",
      lat: 41.0428,
      lng: 29.0075,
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
  for (const cluster of ISTANBUL_CLUSTERS) {
    for (let n = 0; n < cluster.n; n += 1) {
      const lat = jitter(rand, cluster.lat, 0.012);
      const lng = jitter(rand, cluster.lng, 0.018);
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
        source: cluster.neighborhood === WAITLIST_NEIGHBORHOOD ? "waitlist" : "subscriber",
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
