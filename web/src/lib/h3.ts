import { cellToBoundary, cellsToMultiPolygon } from "h3-js";

// Coğrafi hesaplar (hücre ataması, halka, kapsama) API'de yapılır; burada yalnızca
// API'den gelen hücre ID'leri haritada çizilecek GeoJSON'a çevrilir.

export type Feature = {
  type: "Feature";
  properties: Record<string, string | number | boolean | null>;
  geometry:
    | { type: "Polygon"; coordinates: number[][][] }
    | { type: "MultiPolygon"; coordinates: number[][][][] };
};

export type FeatureCollection = { type: "FeatureCollection"; features: Feature[] };

export function cellPolygon(cell: string): number[][] {
  const ring = cellToBoundary(cell, true);
  if (ring.length && (ring[0][0] !== ring.at(-1)![0] || ring[0][1] !== ring.at(-1)![1])) ring.push([...ring[0]]);
  return ring;
}

export function hexFeature(cell: string, properties: Feature["properties"]): Feature {
  return { type: "Feature", properties: { cell, ...properties }, geometry: { type: "Polygon", coordinates: [cellPolygon(cell)] } };
}

/** Bir hücre kümesinin dış sınırı (hub hizmet halkası). */
export function outline(cells: string[], properties: Feature["properties"]): Feature {
  return {
    type: "Feature",
    properties,
    geometry: { type: "MultiPolygon", coordinates: cellsToMultiPolygon(cells, true) },
  };
}

export const collection = (features: Feature[]): FeatureCollection => ({ type: "FeatureCollection", features });
