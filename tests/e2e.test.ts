/** Integration tests against a running server with the seed data loaded: BASE_URL=http://localhost:3100 npm test */
import assert from "node:assert/strict";
import { test } from "node:test";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

class Client {
  cookie = "";
  ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`; // isolates per-IP rate limits between tests
  async req(path: string, init: RequestInit = {}) {
    const r = await fetch(BASE + path, { ...init, headers: { ...(init.headers as object), cookie: this.cookie, "x-forwarded-for": this.ip }, redirect: "manual" });
    const sc = r.headers.get("set-cookie"); if (sc) this.cookie = sc.split(";")[0];
    return { status: r.status, body: await r.json().catch(() => ({})) as any, res: r };
  }
  json(path: string, method: string, body: unknown) { return this.req(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); }
  async login(email: string) { const r = await this.json("/api/auth/login", "POST", { email, password: "RoadSense@123" }); assert.equal(r.status, 200, JSON.stringify(r.body)); return this; }
}
const as = (email: string) => new Client().login(email);
const reportForm = (over: object = {}, files = 1) => {
  const fd = new FormData();
  fd.append("data", JSON.stringify({ latitude: 10.7712, longitude: 78.7712, address: "Test Rd, Trichy", area: "KK Nagar", severity: "HIGH", description: "Integration test pothole on the main road", occurredAt: new Date().toISOString(), notifyDepartment: true, force: false, ...over }));
  for (let i = 0; i < files; i++) fd.append("photos", new File([PNG], "p.png", { type: "image/png" }));
  return fd;
};

test("unauthenticated API access is rejected", async () => {
  const c = new Client();
  assert.equal((await c.req("/api/reports")).status, 401);
  assert.equal((await c.req("/api/gov/reports")).status, 401);
});

test("login failure is generic; bad payloads validated", async () => {
  const c = new Client();
  const r = await c.json("/api/auth/login", "POST", { email: "citizen@roadsense.test", password: "wrong" });
  assert.equal(r.status, 401); assert.match(r.body.error, /Incorrect email or password/);
  assert.equal((await c.json("/api/auth/register", "POST", { name: "x", email: "bad", password: "short" })).status, 400);
});

test("full pothole lifecycle: report → duplicate guard → gov workflow → citizen notified", async () => {
  const cit = await as("citizen@roadsense.test");
  const gov = await as("gov@roadsense.test");

  const noPhoto = await cit.req("/api/reports", { method: "POST", body: reportForm({}, 0) });
  assert.equal(noPhoto.status, 400); assert.match(noPhoto.body.error, /photograph/i);

  const lat = 10.8100 + Math.random() * 0.01, lng = 78.6900 + Math.random() * 0.01; // inside TCMC area
  const created = await cit.req("/api/reports", { method: "POST", body: reportForm({ latitude: lat, longitude: lng }) });
  assert.equal(created.status, 200, JSON.stringify(created.body));
  const rep = created.body.report; assert.match(rep.code, /^RS-\d{4}-\d{6}$/); assert.equal(rep.status, "SUBMITTED");

  const dup = await cit.req("/api/reports", { method: "POST", body: reportForm({ latitude: lat + 0.00005, longitude: lng }) });
  assert.equal(dup.status, 409); assert.equal(dup.body.duplicate, true);
  const forced = await cit.req("/api/reports", { method: "POST", body: reportForm({ latitude: lat + 0.00005, longitude: lng, force: true }) });
  assert.equal(forced.status, 200);

  // illegal transition + gov flow
  const bad = await gov.json(`/api/gov/reports/${rep.id}`, "POST", { action: "resolve", note: "too early" });
  assert.equal(bad.status, 409);
  assert.equal((await gov.json(`/api/gov/reports/${rep.id}`, "POST", { action: "reject", reason: "x" })).status, 400);
  assert.equal((await gov.json(`/api/gov/reports/${rep.id}`, "POST", { action: "verify" })).status, 200);
  const detail = await gov.req(`/api/gov/reports/${rep.id}`);
  const team = detail.body.teams[0].id;
  assert.equal((await gov.json(`/api/gov/reports/${rep.id}`, "POST", { action: "assign", teamId: team, priority: "HIGH" })).status, 200);
  assert.equal((await gov.json(`/api/gov/reports/${rep.id}`, "POST", { action: "start" })).status, 200);
  assert.equal((await gov.json(`/api/gov/reports/${rep.id}`, "POST", { action: "resolve", note: "Filled and sealed." })).status, 200);

  const d = await cit.req(`/api/reports/${rep.id}`);
  assert.equal(d.body.report.status, "RESOLVED");
  assert.deepEqual(d.body.report.history.map((h: any) => h.to), ["SUBMITTED", "UNDER_REVIEW", "VERIFIED", "ASSIGNED", "IN_PROGRESS", "RESOLVED"]);
  const notes = (await cit.req("/api/notifications")).body.items.map((n: any) => n.type);
  for (const t of ["REPORT_SUBMITTED", "REPORT_VERIFIED", "REPAIR_ASSIGNED", "REPAIR_IN_PROGRESS", "REPAIR_COMPLETED"]) assert.ok(notes.includes(t), `missing ${t}`);
  // resolved reports can't be edited/deleted
  assert.equal((await cit.json(`/api/reports/${rep.id}`, "PATCH", { description: "changed description here" })).status, 409);
});

test("role & ownership enforcement", async () => {
  const cit = await as("citizen@roadsense.test"), owner = await as("owner@roadsense.test"), gov = await as("gov@roadsense.test"), hw = await as("highways@roadsense.test");
  assert.equal((await cit.req("/api/gov/stats")).status, 403);
  assert.equal((await cit.req("/api/admin/users")).status, 403);
  assert.equal((await gov.req("/api/admin/users")).status, 403);
  assert.equal((await cit.req("/api/vehicle-damage")).status, 403); // citizen is not a vehicle owner
  const mine = (await owner.req("/api/reports?scope=mine")).body.items;
  if (mine.length) assert.equal((await cit.json(`/api/reports/${mine[0].id}`, "PATCH", { description: "hijack attempt text" })).status, 403);
  assert.equal((await cit.req(`/api/reports/${mine[0]?.id}`, { method: "DELETE" })).status, 403);
  // department scoping: highways official cannot open a city-corporation complaint
  const list = (await gov.req("/api/gov/reports?pageSize=100")).body.items;
  const cityOnly = list.find((r: any) => r.department?.includes("City"));
  assert.ok(cityOnly);
  assert.equal((await hw.req(`/api/gov/reports/${cityOnly.id}`)).status, 404);
});

test("uploads validated by content, not extension", async () => {
  const cit = await as("citizen@roadsense.test");
  const fd = reportForm({ latitude: 10.99, longitude: 78.99 }, 0);
  fd.append("photos", new File([Buffer.from("<?php echo 1; ?>")], "evil.png", { type: "image/png" }));
  const r = await cit.req("/api/reports", { method: "POST", body: fd });
  assert.equal(r.status, 415);
});

test("detection runs in honest demo mode without a model", async () => {
  const cit = await as("citizen@roadsense.test");
  const fd = new FormData(); fd.append("image", new File([PNG], "x.png", { type: "image/png" }));
  const r = await cit.req("/api/detect", { method: "POST", body: fd });
  if ((await cit.req("/api/config")).body.integrations.detection) return;
  assert.equal(r.body.mode, "demo"); assert.equal(r.body.detected, undefined);
});

test("vehicle damage: create, totals, download, estimates upload", async () => {
  const owner = await as("owner@roadsense.test");
  const fd = new FormData();
  fd.append("data", JSON.stringify({ registration: "tn45 zz 9999", vehicleType: "BIKE", vehicleModel: "Royal Enfield", incidentAt: new Date().toISOString(), latitude: 10.8, longitude: 78.7, address: "Cantonment",
    description: "Front fork bent after pothole impact", labourCost: 500, components: [{ component: "SUSPENSION", action: "REPAIR", repairCost: 2000, replacementCost: 9000 }, { component: "TYRES", action: "REPLACE", repairCost: 100, replacementCost: 3000 }] }));
  fd.append("photos", new File([PNG], "d.png", { type: "image/png" }));
  const c = await owner.req("/api/vehicle-damage", { method: "POST", body: fd });
  assert.equal(c.status, 200, JSON.stringify(c.body));
  assert.equal(c.body.report.totals.total, 5500);
  const id = c.body.report.id;
  const up = new FormData(); up.append("file", new File([Buffer.from("%PDF-1.4 test")], "quote.pdf")); up.append("kind", "QUOTATION"); up.append("amount", "5200");
  assert.equal((await owner.req(`/api/vehicle-damage/${id}/estimates`, { method: "POST", body: up })).status, 200);
  const dl = await owner.req(`/api/vehicle-damage/${id}/report`);
  assert.equal(dl.status, 200); assert.match(dl.res.headers.get("content-disposition") ?? "", /attachment/);
  const upd = await owner.json(`/api/vehicle-damage/${id}`, "PATCH", { labourCost: 1000 });
  assert.equal(upd.body.report.totals.total, 6000);
  assert.equal((await owner.req(`/api/vehicle-damage/${id}`, { method: "DELETE" })).status, 200);
});

test("proximity alerts: high severity first, de-duplicated after being recorded", async () => {
  const cit = await as("citizen@roadsense.test");
  const q = "/api/alerts?lat=10.7655&lng=78.8078&radius=500";
  const a = (await cit.req(q)).body.alerts; assert.ok(a.length > 0);
  assert.equal(a[0].severity, "HIGH");
  await cit.json("/api/alerts", "POST", { reportId: a[0].id, distanceM: a[0].distanceM });
  assert.equal((await cit.req(q)).body.alerts.find((x: any) => x.id === a[0].id).alreadyAlerted, true);
});

test("admin safeguards and settings validation", async () => {
  const admin = await as("admin@roadsense.test");
  const users = (await admin.req("/api/admin/users?q=admin@")).body.items;
  assert.equal((await admin.json(`/api/admin/users/${users[0].id}`, "PATCH", { isActive: false })).status, 400);
  assert.equal((await admin.json("/api/admin/settings", "PATCH", { severity: { highMinCm: 4, mediumMinCm: 6 } })).status, 400);
  assert.ok((await admin.req("/api/admin/audit")).body.total > 0);
  const gov = await as("gov@roadsense.test");
  assert.equal((await gov.req("/api/admin/audit")).status, 403);
});

test("login rate limiting kicks in", async () => {
  const c = new Client(); let last = 0;
  for (let i = 0; i < 20; i++) last = (await c.json("/api/auth/login", "POST", { email: "nobody@roadsense.test", password: "x" })).status;
  assert.equal(last, 429);
});

test("admin can route a report to a department; only that department's officials then see it", async () => {
  const admin = await as("admin@roadsense.test"), cit = await as("citizen@roadsense.test"), city = await as("gov@roadsense.test"), hw = await as("highways@roadsense.test");
  const created = await cit.req("/api/reports", { method: "POST", body: reportForm({ latitude: 10.8000 + Math.random() * 0.02, longitude: 78.6700 + Math.random() * 0.02, force: true }) });
  const id = created.body.report.id;
  assert.equal((await hw.req(`/api/gov/reports/${id}`)).status, 404);
  const deps = (await admin.req("/api/admin/departments")).body.items;
  const hwDep = deps.find((d: any) => d.code === "HWD-TRY");
  assert.equal((await admin.json(`/api/admin/reports/${id}`, "PATCH", { departmentId: "nope" })).status, 400);
  assert.equal((await admin.json(`/api/admin/reports/${id}`, "PATCH", { departmentId: hwDep.id })).status, 200);
  assert.equal((await hw.req(`/api/gov/reports/${id}`)).status, 200);
  assert.equal((await city.req(`/api/gov/reports/${id}`)).status, 404);
  assert.equal((await admin.req(`/api/gov/reports/${id}`)).body.isAdmin, true);
  assert.equal((await cit.json(`/api/admin/reports/${id}`, "PATCH", { departmentId: hwDep.id })).status, 403);
});
