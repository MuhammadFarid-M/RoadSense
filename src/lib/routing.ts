import { pointToSegmentM } from "./geo";

export type Hazard = { id: string; lat: number; lng: number; weight: number };
export type LatLng = [number, number];

/** Counts hazards within `thresholdM` of the polyline and sums their severity weight. */
export function scoreRoute(line: LatLng[], hazards: Hazard[], thresholdM = 30) {
  const hit = new Set<string>();
  let score = 0;
  for (const h of hazards) {
    for (let i = 0; i < line.length - 1; i++) {
      if (pointToSegmentM([h.lat, h.lng], line[i], line[i + 1]) <= thresholdM) {
        if (!hit.has(h.id)) { hit.add(h.id); score += h.weight; }
        break;
      }
    }
  }
  return { score, hazardIds: [...hit] };
}

export const SEVERITY_WEIGHT = { HIGH: 5, MEDIUM: 2, LOW: 1 } as const;
