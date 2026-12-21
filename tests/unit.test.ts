import assert from "node:assert/strict";
import { test } from "node:test";
import { bbox, haversine, pointToSegmentM } from "../src/lib/geo";
import { classifyDepth } from "../src/lib/severity";
import { canTransition, reportCode } from "../src/lib/workflow";
import { damageTotals } from "../src/lib/damage";
import { scoreRoute } from "../src/lib/routing";

test("haversine ~ known distance", () => {
  const d = haversine(10.7905, 78.7047, 10.8231, 78.6868);
  assert.ok(d > 3500 && d < 4500, String(d));
  assert.equal(Math.round(haversine(10, 78, 10, 78)), 0);
});
test("bbox contains points inside radius", () => {
  const b = bbox(10.79, 78.7, 500);
  const near = [10.7925, 78.7];
  assert.ok(near[0] > b.minLat && near[0] < b.maxLat && near[1] > b.minLng && near[1] < b.maxLng);
});
test("severity thresholds: >10 high, 5-10 medium, <5 low", () => {
  assert.equal(classifyDepth(10.1), "HIGH");
  assert.equal(classifyDepth(10), "MEDIUM");
  assert.equal(classifyDepth(5), "MEDIUM");
  assert.equal(classifyDepth(4.9), "LOW");
  assert.equal(classifyDepth(8, { highMinCm: 7, mediumMinCm: 3 }), "HIGH");
});
test("workflow transitions", () => {
  assert.ok(canTransition("SUBMITTED", "UNDER_REVIEW"));
  assert.ok(!canTransition("SUBMITTED", "RESOLVED"));
  assert.ok(!canTransition("RESOLVED", "IN_PROGRESS"));
  assert.ok(!canTransition("REJECTED", "VERIFIED"));
});
test("report code format", () => assert.equal(reportCode(2026, 124), "RS-2026-000124"));
test("damage totals use repair or replacement per action + labour", () => {
  const t = damageTotals([{ action: "REPAIR", repairCost: 100, replacementCost: 900 }, { action: "REPLACE", repairCost: 50, replacementCost: 400 }], 70);
  assert.deepEqual(t, { parts: 500, labour: 70, total: 570 });
});
test("route scoring counts hazards near the line only", () => {
  const line: [number, number][] = [[10.0, 78.0], [10.0, 78.01]];
  const s = scoreRoute(line, [{ id: "a", lat: 10.0001, lng: 78.005, weight: 5 }, { id: "b", lat: 10.01, lng: 78.005, weight: 5 }]);
  assert.deepEqual(s.hazardIds, ["a"]);
  assert.equal(s.score, 5);
  assert.ok(pointToSegmentM([10.0001, 78.005], line[0], line[1]) < 15);
});
