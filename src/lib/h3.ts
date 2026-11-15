import {
  cellToBoundary,
  cellToLatLng,
  cellToParent,
  gridDisk,
  gridDistance,
  latLngToCell,
} from "h3-js";

export const H3_RES = {
  city: 7,
  hub: 8,
  courier: 9,
} as const;

export const SERVICE_RING = 8;

export function toCells(lat: number, lng: number) {
  const h3r9 = latLngToCell(lat, lng, H3_RES.courier);
  return {
    h3r9,
    h3r8: cellToParent(h3r9, H3_RES.hub),
    h3r7: cellToParent(h3r9, H3_RES.city),
  };
}

export function serviceArea(hubCell: string, k = SERVICE_RING): string[] {
  return gridDisk(hubCell, k);
}

export function cellDistance(a: string, b: string): number {
  try {
    return gridDistance(a, b);
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

export function cellPolygon(cell: string): number[][] {
  const ring = cellToBoundary(cell).map(([lat, lng]) => [lng, lat] as number[]);
  if (ring.length && (ring[0][0] !== ring.at(-1)?.[0] || ring[0][1] !== ring.at(-1)?.[1])) {
    ring.push([...ring[0]!]);
  }
  return ring;
}

export function cellCenter(cell: string): { lat: number; lng: number } {
  const [lat, lng] = cellToLatLng(cell);
  return { lat, lng };
}

export function hexFeature(
  cell: string,
  properties: Record<string, string | number | boolean | null>,
) {
  return {
    type: "Feature" as const,
    properties: { cell, ...properties } as Record<string, string | number | boolean | null> & {
      cell: string;
    },
    geometry: {
      type: "Polygon" as const,
      coordinates: [cellPolygon(cell)],
    },
  };
}
