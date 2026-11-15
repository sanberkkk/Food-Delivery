import { mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { createSeedStore } from "./seed";
import type { Store } from "./types";

const dataDir = path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "db.json");

let memory: Store | null = null;

function persist(store: Store) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(dbPath, JSON.stringify(store, null, 2));
  memory = store;
}

export function loadStore(): Store {
  if (memory) return memory;
  try {
    memory = JSON.parse(readFileSync(dbPath, "utf8")) as Store;
    return memory;
  } catch {
    const seeded = createSeedStore();
    persist(seeded);
    return seeded;
  }
}

export function saveStore(store: Store) {
  persist(store);
}

export function resetStore(): Store {
  const seeded = createSeedStore();
  persist(seeded);
  return seeded;
}
