-- RedefineTables
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CostSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scope" TEXT NOT NULL,
    "scopeId" TEXT NOT NULL,
    "cadence" TEXT NOT NULL DEFAULT 'DAILY',
    "periodStart" DATETIME NOT NULL,
    "periodEnd" DATETIME NOT NULL,
    "miles" REAL NOT NULL,
    "loadedMiles" REAL NOT NULL,
    "deadheadMiles" REAL NOT NULL,
    "revenue" REAL NOT NULL,
    "fuelCost" REAL NOT NULL,
    "driverPay" REAL NOT NULL,
    "maintenance" REAL NOT NULL,
    "insurance" REAL NOT NULL,
    "tolls" REAL NOT NULL,
    "overhead" REAL NOT NULL,
    "permitsTires" REAL NOT NULL,
    "truckPayments" REAL NOT NULL,
    "cpm" REAL NOT NULL,
    "variableCpm" REAL NOT NULL DEFAULT 0,
    "rpm" REAL NOT NULL,
    "marginPerMile" REAL NOT NULL,
    "netContributionUsd" REAL NOT NULL DEFAULT 0,
    "sources" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "driverId" TEXT,
    "truckId" TEXT,
    "loadId" TEXT,
    CONSTRAINT "CostSnapshot_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "CostSnapshot_truckId_fkey" FOREIGN KEY ("truckId") REFERENCES "Truck" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_CostSnapshot" ("cpm", "createdAt", "deadheadMiles", "driverId", "driverPay", "fuelCost", "id", "insurance", "loadedMiles", "maintenance", "marginPerMile", "miles", "overhead", "periodEnd", "periodStart", "permitsTires", "revenue", "rpm", "scope", "scopeId", "tolls", "truckId", "truckPayments") SELECT "cpm", "createdAt", "deadheadMiles", "driverId", "driverPay", "fuelCost", "id", "insurance", "loadedMiles", "maintenance", "marginPerMile", "miles", "overhead", "periodEnd", "periodStart", "permitsTires", "revenue", "rpm", "scope", "scopeId", "tolls", "truckId", "truckPayments" FROM "CostSnapshot";
DROP TABLE "CostSnapshot";
ALTER TABLE "new_CostSnapshot" RENAME TO "CostSnapshot";
CREATE INDEX "CostSnapshot_scope_scopeId_periodStart_idx" ON "CostSnapshot"("scope", "scopeId", "periodStart");
CREATE INDEX "CostSnapshot_cadence_periodStart_idx" ON "CostSnapshot"("cadence", "periodStart");
CREATE TABLE "new_Driver" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fleetId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "eldUsername" TEXT NOT NULL,
    "licenseNumber" TEXT NOT NULL,
    "licenseState" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "homeCity" TEXT NOT NULL,
    "homeState" TEXT NOT NULL,
    "homeLat" REAL NOT NULL DEFAULT 0,
    "homeLon" REAL NOT NULL DEFAULT 0,
    "cycleType" INTEGER NOT NULL,
    "cycleLimit" INTEGER NOT NULL,
    "yearsOnFleet" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "hazmatCert" BOOLEAN NOT NULL DEFAULT false,
    "preferences" TEXT NOT NULL,
    "mobileStatus" TEXT NOT NULL DEFAULT 'READY',
    "mobileStatusUpdatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Driver_fleetId_fkey" FOREIGN KEY ("fleetId") REFERENCES "Fleet" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Driver" ("active", "createdAt", "cycleLimit", "cycleType", "eldUsername", "firstName", "fleetId", "hazmatCert", "homeCity", "homeLat", "homeLon", "homeState", "id", "lastName", "licenseNumber", "licenseState", "phone", "preferences", "yearsOnFleet") SELECT "active", "createdAt", "cycleLimit", "cycleType", "eldUsername", "firstName", "fleetId", "hazmatCert", "homeCity", "homeLat", "homeLon", "homeState", "id", "lastName", "licenseNumber", "licenseState", "phone", "preferences", "yearsOnFleet" FROM "Driver";
DROP TABLE "Driver";
ALTER TABLE "new_Driver" RENAME TO "Driver";
CREATE UNIQUE INDEX "Driver_eldUsername_key" ON "Driver"("eldUsername");
PRAGMA foreign_key_check("CostSnapshot");
PRAGMA foreign_key_check("Driver");
PRAGMA foreign_keys=ON;
