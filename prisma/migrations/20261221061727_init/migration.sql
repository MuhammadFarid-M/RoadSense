-- CreateEnum
CREATE TYPE "Severity" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'VERIFIED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ConfirmationType" AS ENUM ('STILL_EXISTS', 'REPAIRED');

-- CreateEnum
CREATE TYPE "ImageKind" AS ENUM ('REPORT', 'BEFORE', 'AFTER');

-- CreateEnum
CREATE TYPE "VehicleType" AS ENUM ('CAR', 'BIKE', 'SCOOTER', 'TRUCK', 'OTHER');

-- CreateEnum
CREATE TYPE "DamageReportStatus" AS ENUM ('SUBMITTED', 'ACKNOWLEDGED', 'CLOSED');

-- CreateEnum
CREATE TYPE "Priority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "UpdateKind" AS ENUM ('NOTE', 'BEFORE_PHOTO', 'AFTER_PHOTO', 'COMPLETION');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('NEARBY_ALERT', 'REPORT_SUBMITTED', 'GOV_ACKNOWLEDGED', 'REPORT_VERIFIED', 'REPORT_REJECTED', 'REPAIR_ASSIGNED', 'REPAIR_IN_PROGRESS', 'REPAIR_COMPLETED', 'DAMAGE_UPDATE', 'NEW_COMPLAINT', 'SYSTEM');

-- CreateTable
CREATE TABLE "Role" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "label" TEXT NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Department" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "centerLat" DOUBLE PRECISION NOT NULL,
    "centerLng" DOUBLE PRECISION NOT NULL,
    "radiusKm" DOUBLE PRECISION NOT NULL DEFAULT 15,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RepairTeam" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "RepairTeam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "passwordHash" TEXT NOT NULL,
    "roleId" INTEGER NOT NULL,
    "departmentId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "emailAlerts" BOOLEAN NOT NULL DEFAULT false,
    "alertRadiusM" INTEGER NOT NULL DEFAULT 250,
    "alertSound" BOOLEAN NOT NULL DEFAULT true,
    "failedLogins" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastLoginAt" TIMESTAMP(3),

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Location" (
    "id" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "address" TEXT,
    "area" TEXT,
    "city" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PotholeReport" (
    "id" TEXT NOT NULL,
    "seq" SERIAL NOT NULL,
    "code" TEXT,
    "reporterId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "departmentId" TEXT,
    "severity" "Severity" NOT NULL,
    "status" "ReportStatus" NOT NULL DEFAULT 'SUBMITTED',
    "description" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "notifyDepartment" BOOLEAN NOT NULL DEFAULT false,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "hiddenReason" TEXT,
    "rejectionReason" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PotholeReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PotholeImage" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "kind" "ImageKind" NOT NULL DEFAULT 'REPORT',
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PotholeImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PotholeDetection" (
    "id" TEXT NOT NULL,
    "reportId" TEXT,
    "userId" TEXT,
    "modelName" TEXT NOT NULL,
    "modelVersion" TEXT,
    "imageWidth" INTEGER,
    "imageHeight" INTEGER,
    "count" INTEGER NOT NULL DEFAULT 0,
    "maxConfidence" DOUBLE PRECISION,
    "severity" "Severity",
    "detections" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PotholeDetection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommunityConfirmation" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "ConfirmationType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommunityConfirmation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportStatusHistory" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "fromStatus" "ReportStatus",
    "toStatus" "ReportStatus" NOT NULL,
    "comment" TEXT,
    "changedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GovernmentAssignment" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "assignedById" TEXT NOT NULL,
    "priority" "Priority" NOT NULL DEFAULT 'NORMAL',
    "targetDate" TIMESTAMP(3),
    "notes" TEXT,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GovernmentAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RepairUpdate" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "kind" "UpdateKind" NOT NULL DEFAULT 'NOTE',
    "message" TEXT,
    "photoUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RepairUpdate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleDetail" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "registration" TEXT NOT NULL,
    "type" "VehicleType" NOT NULL,
    "model" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VehicleDetail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleDamageReport" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "potholeId" TEXT,
    "locationId" TEXT NOT NULL,
    "incidentAt" TIMESTAMP(3) NOT NULL,
    "description" TEXT NOT NULL,
    "howItHappened" TEXT,
    "status" "DamageReportStatus" NOT NULL DEFAULT 'SUBMITTED',
    "govNote" TEXT,
    "labourCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VehicleDamageReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleDamageImage" (
    "id" TEXT NOT NULL,
    "damageId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VehicleDamageImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DamageComponent" (
    "id" TEXT NOT NULL,
    "damageId" TEXT NOT NULL,
    "component" TEXT NOT NULL,
    "otherLabel" TEXT,
    "repairCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "replacementCost" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "DamageComponent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RepairEstimate" (
    "id" TEXT NOT NULL,
    "damageId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "amount" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RepairEstimate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "link" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlertHistory" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "distanceM" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AlertHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "details" JSONB,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "Role_name_key" ON "Role"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Department_name_key" ON "Department"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Department_code_key" ON "Department"("code");

-- CreateIndex
CREATE UNIQUE INDEX "RepairTeam_departmentId_name_key" ON "RepairTeam"("departmentId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_roleId_idx" ON "User"("roleId");

-- CreateIndex
CREATE INDEX "User_departmentId_idx" ON "User"("departmentId");

-- CreateIndex
CREATE INDEX "Location_latitude_longitude_idx" ON "Location"("latitude", "longitude");

-- CreateIndex
CREATE INDEX "Location_area_idx" ON "Location"("area");

-- CreateIndex
CREATE UNIQUE INDEX "PotholeReport_seq_key" ON "PotholeReport"("seq");

-- CreateIndex
CREATE UNIQUE INDEX "PotholeReport_code_key" ON "PotholeReport"("code");

-- CreateIndex
CREATE INDEX "PotholeReport_status_idx" ON "PotholeReport"("status");

-- CreateIndex
CREATE INDEX "PotholeReport_severity_idx" ON "PotholeReport"("severity");

-- CreateIndex
CREATE INDEX "PotholeReport_departmentId_status_idx" ON "PotholeReport"("departmentId", "status");

-- CreateIndex
CREATE INDEX "PotholeReport_reporterId_idx" ON "PotholeReport"("reporterId");

-- CreateIndex
CREATE INDEX "PotholeReport_createdAt_idx" ON "PotholeReport"("createdAt");

-- CreateIndex
CREATE INDEX "PotholeReport_locationId_idx" ON "PotholeReport"("locationId");

-- CreateIndex
CREATE INDEX "PotholeImage_reportId_idx" ON "PotholeImage"("reportId");

-- CreateIndex
CREATE INDEX "PotholeDetection_reportId_idx" ON "PotholeDetection"("reportId");

-- CreateIndex
CREATE INDEX "CommunityConfirmation_reportId_type_idx" ON "CommunityConfirmation"("reportId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "CommunityConfirmation_reportId_userId_type_key" ON "CommunityConfirmation"("reportId", "userId", "type");

-- CreateIndex
CREATE INDEX "ReportStatusHistory_reportId_createdAt_idx" ON "ReportStatusHistory"("reportId", "createdAt");

-- CreateIndex
CREATE INDEX "GovernmentAssignment_reportId_idx" ON "GovernmentAssignment"("reportId");

-- CreateIndex
CREATE INDEX "GovernmentAssignment_teamId_status_idx" ON "GovernmentAssignment"("teamId", "status");

-- CreateIndex
CREATE INDEX "RepairUpdate_reportId_createdAt_idx" ON "RepairUpdate"("reportId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "VehicleDetail_ownerId_registration_key" ON "VehicleDetail"("ownerId", "registration");

-- CreateIndex
CREATE UNIQUE INDEX "VehicleDamageReport_code_key" ON "VehicleDamageReport"("code");

-- CreateIndex
CREATE INDEX "VehicleDamageReport_ownerId_idx" ON "VehicleDamageReport"("ownerId");

-- CreateIndex
CREATE INDEX "VehicleDamageReport_potholeId_idx" ON "VehicleDamageReport"("potholeId");

-- CreateIndex
CREATE INDEX "VehicleDamageImage_damageId_idx" ON "VehicleDamageImage"("damageId");

-- CreateIndex
CREATE INDEX "DamageComponent_damageId_idx" ON "DamageComponent"("damageId");

-- CreateIndex
CREATE INDEX "RepairEstimate_damageId_idx" ON "RepairEstimate"("damageId");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "AlertHistory_userId_createdAt_idx" ON "AlertHistory"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AlertHistory_userId_reportId_idx" ON "AlertHistory"("userId", "reportId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");

-- CreateIndex
CREATE INDEX "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");

-- AddForeignKey
ALTER TABLE "RepairTeam" ADD CONSTRAINT "RepairTeam_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PotholeReport" ADD CONSTRAINT "PotholeReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PotholeReport" ADD CONSTRAINT "PotholeReport_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PotholeReport" ADD CONSTRAINT "PotholeReport_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PotholeImage" ADD CONSTRAINT "PotholeImage_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "PotholeReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PotholeDetection" ADD CONSTRAINT "PotholeDetection_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "PotholeReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommunityConfirmation" ADD CONSTRAINT "CommunityConfirmation_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "PotholeReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommunityConfirmation" ADD CONSTRAINT "CommunityConfirmation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportStatusHistory" ADD CONSTRAINT "ReportStatusHistory_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "PotholeReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportStatusHistory" ADD CONSTRAINT "ReportStatusHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GovernmentAssignment" ADD CONSTRAINT "GovernmentAssignment_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "PotholeReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GovernmentAssignment" ADD CONSTRAINT "GovernmentAssignment_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "RepairTeam"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GovernmentAssignment" ADD CONSTRAINT "GovernmentAssignment_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepairUpdate" ADD CONSTRAINT "RepairUpdate_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "PotholeReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepairUpdate" ADD CONSTRAINT "RepairUpdate_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleDetail" ADD CONSTRAINT "VehicleDetail_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleDamageReport" ADD CONSTRAINT "VehicleDamageReport_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleDamageReport" ADD CONSTRAINT "VehicleDamageReport_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "VehicleDetail"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleDamageReport" ADD CONSTRAINT "VehicleDamageReport_potholeId_fkey" FOREIGN KEY ("potholeId") REFERENCES "PotholeReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleDamageReport" ADD CONSTRAINT "VehicleDamageReport_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleDamageImage" ADD CONSTRAINT "VehicleDamageImage_damageId_fkey" FOREIGN KEY ("damageId") REFERENCES "VehicleDamageReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DamageComponent" ADD CONSTRAINT "DamageComponent_damageId_fkey" FOREIGN KEY ("damageId") REFERENCES "VehicleDamageReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepairEstimate" ADD CONSTRAINT "RepairEstimate_damageId_fkey" FOREIGN KEY ("damageId") REFERENCES "VehicleDamageReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertHistory" ADD CONSTRAINT "AlertHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertHistory" ADD CONSTRAINT "AlertHistory_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "PotholeReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
