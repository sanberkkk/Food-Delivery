import { hexFeature, serviceArea } from "./h3";
import { nearestHub } from "./optimize";
import type { Store } from "./types";

export function buildMapData(store: Store) {
  const demand = new Map<string, number>();
  for (const user of store.users) {
    demand.set(user.h3r8, (demand.get(user.h3r8) ?? 0) + 1);
  }

  const covered = new Set<string>();
  const hubAreas = store.hubs.map((hub) => {
    const cells = serviceArea(hub.h3r8);
    cells.forEach((cell) => covered.add(cell));
    return {
      hubId: hub.id,
      name: hub.name,
      cells,
      polygon: {
        type: "FeatureCollection" as const,
        features: cells.map((cell) =>
          hexFeature(cell, { hubId: hub.id, kind: "service" }),
        ),
      },
    };
  });

  const demandFeatures = [...demand.entries()].map(([cell, count]) => {
    const inService = covered.has(cell);
    return hexFeature(cell, {
      demand: count,
      kind: inService ? "demand" : "gap",
    });
  });

  const userPoints = store.users.map((user) => {
    const match = nearestHub(user, store.hubs);
    return {
      type: "Feature" as const,
      properties: {
        id: user.id,
        name: user.name,
        hubId: match?.hub.id ?? null,
        source: user.source,
      },
      geometry: {
        type: "Point" as const,
        coordinates: [user.lng, user.lat],
      },
    };
  });

  return {
    demand: {
      type: "FeatureCollection" as const,
      features: demandFeatures,
    },
    users: {
      type: "FeatureCollection" as const,
      features: userPoints,
    },
    hubs: store.hubs.map((hub) => ({
      ...hub,
      area: hubAreas.find((item) => item.hubId === hub.id)!,
    })),
    stats: {
      users: store.users.length,
      waitlist: store.users.filter((user) => user.source === "waitlist").length,
      cells: demand.size,
      gapCells: demandFeatures.filter((feature) => feature.properties.kind === "gap")
        .length,
    },
  };
}
