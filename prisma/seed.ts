/**
 * Seed data for local testing. Locations are sample points around Trichy (Tiruchirappalli), Tamil Nadu —
 * approximate, for demonstration only. Images are generated placeholders, not real photographs.
 * All demo accounts share the password "RoadSense@123".
 */
import { PrismaClient, type ReportStatus, type Severity } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();
const PASSWORD = "RoadSense@123";
const day = 86400_000;
const ago = (d: number, h = 0) => new Date(Date.now() - d * day - h * 3600_000);

const AREAS = [
  { area: "BHEL Road", lat: 10.7655, lng: 78.8078, road: "BHEL Road" },
  { area: "Thillai Nagar", lat: 10.8231, lng: 78.6868, road: "Thillai Nagar Main Road" },
  { area: "Cantonment", lat: 10.8057, lng: 78.6912, road: "Cantonment, Bharathidasan Road" },
  { area: "Srirangam", lat: 10.8627, lng: 78.6932, road: "Srirangam Trunk Road" },
  { area: "Woraiyur", lat: 10.8141, lng: 78.6958, road: "Woraiyur Main Road" },
  { area: "KK Nagar", lat: 10.7598, lng: 78.7002, road: "KK Nagar, Madurai Road" },
  { area: "Tennur", lat: 10.8199, lng: 78.6852, road: "Tennur High Road" },
  { area: "Airport Road", lat: 10.7652, lng: 78.7093, road: "Trichy Airport Road" },
];

const DESCS = [
  "Deep pothole near the junction, two-wheelers swerve to avoid it.", "Large crater in the left lane, filled with water after rain.",
  "Edge of the road has broken away leaving a sharp-edged hole.", "Series of small potholes along the bus stop.",
  "Pothole just after the speed breaker, hard to see at night.", "Road surface has cracked and sunk, vehicles bounce badly.",
  "Pothole beside the drain cover, risky for cyclists.", "Wide patch of loose gravel and a hole in the centre of the road.",
];

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.SEED_FORCE !== "1") {
    throw new Error("Refusing to seed in production: this script DELETES all data. Set SEED_FORCE=1 to override.");
  }
  await db.$transaction([
    db.auditLog.deleteMany(), db.alertHistory.deleteMany(), db.notification.deleteMany(), db.repairEstimate.deleteMany(), db.damageComponent.deleteMany(),
    db.vehicleDamageImage.deleteMany(), db.vehicleDamageReport.deleteMany(), db.vehicleDetail.deleteMany(), db.repairUpdate.deleteMany(), db.governmentAssignment.deleteMany(),
    db.reportStatusHistory.deleteMany(), db.communityConfirmation.deleteMany(), db.potholeDetection.deleteMany(), db.potholeImage.deleteMany(), db.potholeReport.deleteMany(),
    db.location.deleteMany(), db.user.deleteMany(), db.repairTeam.deleteMany(), db.department.deleteMany(), db.role.deleteMany(), db.systemSetting.deleteMany(),
  ]);

  const roles = Object.fromEntries(await Promise.all(
    [["CITIZEN", "Citizen / Driver"], ["VEHICLE_OWNER", "Vehicle Owner"], ["GOVERNMENT", "Government Authority"], ["ADMIN", "Administrator"]]
      .map(async ([name, label]) => [name, await db.role.create({ data: { name, label } })] as const),
  ));

  const city = await db.department.create({ data: { name: "Trichy City Municipal Corporation – Roads", code: "TCMC", email: "roads@tcmc.example", centerLat: 10.8050, centerLng: 78.6856, radiusKm: 12 } });
  const hwy = await db.department.create({ data: { name: "Highways Department – Trichy Division", code: "HWD-TRY", email: "trichy@highways.example", centerLat: 10.7655, centerLng: 78.8078, radiusKm: 8 } });
  const teams = await Promise.all([
    db.repairTeam.create({ data: { departmentId: city.id, name: "Patchwork Crew A" } }), db.repairTeam.create({ data: { departmentId: city.id, name: "Patchwork Crew B" } }),
    db.repairTeam.create({ data: { departmentId: city.id, name: "Emergency Response Unit" } }), db.repairTeam.create({ data: { departmentId: hwy.id, name: "Highway Maintenance Team 1" } }),
  ]);

  const hash = await bcrypt.hash(PASSWORD, 11);
  const mk = (name: string, email: string, role: string, extra = {}) =>
    db.user.create({ data: { name, email, passwordHash: hash, roleId: roles[role].id, ...extra } });
  const admin = await mk("Asha Administrator", "admin@roadsense.test", "ADMIN");
  const gov = await mk("Ravi Kumar (Roads Engineer)", "gov@roadsense.test", "GOVERNMENT", { departmentId: city.id, phone: "+91 431 000 0001" });
  const gov2 = await mk("Meena Selvam (Highways)", "highways@roadsense.test", "GOVERNMENT", { departmentId: hwy.id });
  const citizen = await mk("Priya Natarajan", "citizen@roadsense.test", "CITIZEN", { phone: "+91 90000 11111" });
  const owner = await mk("Karthik Subramanian", "owner@roadsense.test", "VEHICLE_OWNER", { phone: "+91 90000 22222" });
  const extras = await Promise.all(["Arun Prakash", "Divya Lakshmi", "Mohammed Ismail", "Sangeetha R"].map((n, i) => mk(n, `user${i + 1}@roadsense.test`, i % 2 ? "VEHICLE_OWNER" : "CITIZEN")));
  const reporters = [citizen, owner, ...extras];

  // ---- Pothole reports ---------------------------------------------------------------
  const plan: { sev: Severity; st: ReportStatus; area: number; ago: number; notify: boolean }[] = [
    { sev: "HIGH", st: "VERIFIED", area: 0, ago: 4, notify: true }, { sev: "HIGH", st: "IN_PROGRESS", area: 1, ago: 9, notify: true },
    { sev: "MEDIUM", st: "SUBMITTED", area: 2, ago: 1, notify: true }, { sev: "LOW", st: "RESOLVED", area: 3, ago: 30, notify: true },
    { sev: "HIGH", st: "ASSIGNED", area: 4, ago: 6, notify: true }, { sev: "MEDIUM", st: "UNDER_REVIEW", area: 5, ago: 3, notify: true },
    { sev: "LOW", st: "SUBMITTED", area: 6, ago: 0, notify: false }, { sev: "MEDIUM", st: "VERIFIED", area: 7, ago: 5, notify: true },
    { sev: "HIGH", st: "RESOLVED", area: 1, ago: 45, notify: true }, { sev: "MEDIUM", st: "REJECTED", area: 2, ago: 12, notify: true },
    { sev: "LOW", st: "SUBMITTED", area: 0, ago: 2, notify: true }, { sev: "HIGH", st: "SUBMITTED", area: 2, ago: 0, notify: true },
    { sev: "MEDIUM", st: "RESOLVED", area: 4, ago: 60, notify: true }, { sev: "LOW", st: "VERIFIED", area: 3, ago: 8, notify: true },
    { sev: "MEDIUM", st: "IN_PROGRESS", area: 6, ago: 14, notify: true }, { sev: "HIGH", st: "SUBMITTED", area: 5, ago: 1, notify: true },
    { sev: "LOW", st: "RESOLVED", area: 7, ago: 75, notify: true }, { sev: "MEDIUM", st: "SUBMITTED", area: 1, ago: 2, notify: true },
    { sev: "HIGH", st: "VERIFIED", area: 0, ago: 7, notify: true }, { sev: "LOW", st: "SUBMITTED", area: 4, ago: 1, notify: false },
    { sev: "MEDIUM", st: "RESOLVED", area: 0, ago: 100, notify: true }, { sev: "HIGH", st: "RESOLVED", area: 6, ago: 120, notify: true },
  ];
  const created: { id: string; dept: string }[] = [];
  for (let i = 0; i < plan.length; i++) {
    const p = plan[i], a = AREAS[p.area];
    const jitter = () => (Math.sin(i * 12.9898) * 0.5) * 0.004; // deterministic scatter (~200 m)
    const dept = a.area === "BHEL Road" || a.area === "Airport Road" ? hwy : city;
    const loc = await db.location.create({ data: { latitude: a.lat + jitter(), longitude: a.lng + Math.cos(i * 4.1414) * 0.002, address: `${a.road}, Tiruchirappalli`, area: a.area, city: "Tiruchirappalli" } });
    const reporter = reporters[i % reporters.length];
    const created_at = ago(p.ago, i % 5);
    const r = await db.potholeReport.create({
      data: {
        reporterId: reporter.id, locationId: loc.id, departmentId: dept.id, severity: p.sev, status: "SUBMITTED", description: DESCS[i % DESCS.length],
        occurredAt: created_at, notifyDepartment: p.notify, createdAt: created_at, rejectionReason: p.st === "REJECTED" ? "Duplicate of an existing report; location is outside municipal limits." : null,
        verifiedAt: ["VERIFIED", "ASSIGNED", "IN_PROGRESS", "RESOLVED"].includes(p.st) ? ago(Math.max(p.ago - 1, 0)) : null,
        resolvedAt: p.st === "RESOLVED" ? ago(Math.max(p.ago - 6 - (i % 4), 0)) : null,
        images: { create: [{ url: `/seed/pothole-${(i % 4) + 1}.svg`, uploadedById: reporter.id }] },
      },
    });
    await db.potholeReport.update({ where: { id: r.id }, data: { code: `RS-${new Date().getFullYear()}-${String(r.seq).padStart(6, "0")}` } });
    created.push({ id: r.id, dept: dept.id });

    // timestamped status history up to the current status
    const path: ReportStatus[] = ["SUBMITTED", "UNDER_REVIEW", "VERIFIED", "ASSIGNED", "IN_PROGRESS", "RESOLVED"];
    const steps = p.st === "REJECTED" ? ["SUBMITTED", "REJECTED"] : path.slice(0, path.indexOf(p.st) + 1);
    let prev: ReportStatus | null = null;
    for (let s = 0; s < steps.length; s++) {
      await db.reportStatusHistory.create({
        data: { reportId: r.id, fromStatus: prev, toStatus: steps[s] as ReportStatus, changedById: s === 0 ? reporter.id : (dept.id === hwy.id ? gov2.id : gov.id),
          comment: s === 0 ? "Report submitted" : steps[s] === "REJECTED" ? "Duplicate / outside limits" : "Status updated by department", createdAt: new Date(created_at.getTime() + s * 0.6 * day) },
      });
      prev = steps[s] as ReportStatus;
    }
    await db.potholeReport.update({ where: { id: r.id }, data: { status: p.st } });

    if (["ASSIGNED", "IN_PROGRESS", "RESOLVED"].includes(p.st)) {
      const team = teams[dept.id === hwy.id ? 3 : i % 3];
      await db.governmentAssignment.create({ data: { reportId: r.id, teamId: team.id, assignedById: dept.id === hwy.id ? gov2.id : gov.id, priority: p.sev === "HIGH" ? "URGENT" : "NORMAL",
        targetDate: new Date(Date.now() + (7 - p.ago) * day), notes: "Cold-mix patching and edge sealing.", status: p.st === "RESOLVED" ? "COMPLETED" : "ACTIVE", completedAt: p.st === "RESOLVED" ? ago(Math.max(p.ago - 6, 0)) : null } });
      await db.repairUpdate.create({ data: { reportId: r.id, authorId: gov.id, kind: "BEFORE_PHOTO", message: "Site inspected before repair.", photoUrl: `/seed/pothole-${(i % 4) + 1}.svg` } });
    }
    if (p.st === "RESOLVED") await db.repairUpdate.create({ data: { reportId: r.id, authorId: gov.id, kind: "COMPLETION", message: "Pothole filled, compacted and sealed." } });

    // community votes
    for (const [k, u] of reporters.slice(0, (i % 4) + 1).entries()) if (u.id !== reporter.id)
      await db.communityConfirmation.create({ data: { reportId: r.id, userId: u.id, type: p.st === "RESOLVED" && k < 2 ? "REPAIRED" : "STILL_EXISTS" } }).catch(() => null);
  }

  // ---- Vehicle damage -----------------------------------------------------------------
  const veh = await db.vehicleDetail.create({ data: { ownerId: owner.id, registration: "TN45 AB 1234", type: "CAR", model: "Maruti Swift" } });
  const dloc = await db.location.create({ data: { latitude: AREAS[0].lat + 0.0006, longitude: AREAS[0].lng, address: "BHEL Road, Tiruchirappalli", area: "BHEL Road", city: "Tiruchirappalli" } });
  const first = await db.potholeReport.findFirstOrThrow({ where: { id: created[0].id } });
  await db.vehicleDamageReport.create({
    data: { code: `VD-${new Date().getFullYear()}-000001-SEED`, ownerId: owner.id, vehicleId: veh.id, potholeId: first.id, locationId: dloc.id, incidentAt: ago(3), description: "Front-left tyre burst and rim bent after hitting a deep pothole at night.",
      howItHappened: "The pothole was in the left lane and not visible in the dark; I could not swerve in time.", labourCost: 1500, status: "ACKNOWLEDGED", govNote: "Acknowledged. Complaint is being addressed.",
      images: { create: [{ url: "/seed/pothole-2.svg" }] },
      components: { create: [{ component: "TYRES", action: "REPLACE", repairCost: 400, replacementCost: 4200 }, { component: "WHEELS_RIMS", action: "REPAIR", repairCost: 2500, replacementCost: 8000 }, { component: "SUSPENSION", action: "REPAIR", repairCost: 1800, replacementCost: 6500 }] } },
  });

  // ---- Notifications / alerts ----------------------------------------------------------
  await db.notification.createMany({ data: [
    { userId: citizen.id, type: "REPORT_SUBMITTED", title: "Report submitted", body: "Your report was received.", link: `/my-reports/${created[0].id}`, createdAt: ago(1) },
    { userId: citizen.id, type: "REPORT_VERIFIED", title: "Pothole verified", body: "A pothole you reported was verified by the authorities.", link: `/my-reports/${created[0].id}`, createdAt: ago(0, 5) },
    { userId: owner.id, type: "DAMAGE_UPDATE", title: "Damage report acknowledged", body: "VD-…-SEED was acknowledged by the authorities.", createdAt: ago(0, 2) },
    { userId: gov.id, type: "NEW_COMPLAINT", title: "New high severity complaint", body: "A high severity complaint was received in Cantonment.", createdAt: ago(0, 1) },
  ] });

  await db.systemSetting.createMany({ data: [
    { key: "severity", value: { highMinCm: 10, mediumMinCm: 5 } }, { key: "duplicateRadiusM", value: 30 },
    { key: "proximityOptionsM", value: [100, 250, 500] }, { key: "communityRepairedThreshold", value: 3 },
  ] });
  await db.auditLog.create({ data: { actorId: admin.id, action: "system.seed", entity: "System", details: { note: "Seed data loaded" } } });
  console.log(`Seeded ${plan.length} reports. Demo logins (password ${PASSWORD}):\n  admin@roadsense.test | gov@roadsense.test | highways@roadsense.test | citizen@roadsense.test | owner@roadsense.test`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
