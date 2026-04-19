-- CreateTable
CREATE TABLE "Fleet" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "hqCity" TEXT NOT NULL,
    "hqState" TEXT NOT NULL,
    "usdot" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Driver" (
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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Driver_fleetId_fkey" FOREIGN KEY ("fleetId") REFERENCES "Fleet" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Truck" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fleetId" TEXT NOT NULL,
    "powerUnitNo" TEXT NOT NULL,
    "vin" TEXT NOT NULL,
    "equipment" TEXT NOT NULL,
    "lengthFt" INTEGER NOT NULL,
    "heightIn" INTEGER NOT NULL,
    "maxWeightLbs" INTEGER NOT NULL,
    "hazmatCapable" BOOLEAN NOT NULL DEFAULT false,
    "mpg" REAL NOT NULL,
    "currentLat" REAL,
    "currentLon" REAL,
    "currentCity" TEXT,
    CONSTRAINT "Truck_fleetId_fkey" FOREIGN KEY ("fleetId") REFERENCES "Fleet" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Load" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fleetId" TEXT NOT NULL,
    "refNumber" TEXT NOT NULL,
    "shipper" TEXT NOT NULL,
    "consignee" TEXT NOT NULL,
    "originCity" TEXT NOT NULL,
    "originState" TEXT NOT NULL,
    "originLat" REAL NOT NULL,
    "originLon" REAL NOT NULL,
    "destCity" TEXT NOT NULL,
    "destState" TEXT NOT NULL,
    "destLat" REAL NOT NULL,
    "destLon" REAL NOT NULL,
    "pickupAt" DATETIME NOT NULL,
    "deliverBy" DATETIME NOT NULL,
    "equipment" TEXT NOT NULL,
    "weightLbs" INTEGER NOT NULL,
    "lengthFt" INTEGER NOT NULL,
    "rateTotal" REAL NOT NULL,
    "rpmAllIn" REAL NOT NULL,
    "loadedMiles" REAL NOT NULL,
    "stops" INTEGER NOT NULL DEFAULT 2,
    "hazmat" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Load_fleetId_fkey" FOREIGN KEY ("fleetId") REFERENCES "Fleet" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Assignment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "loadId" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "truckId" TEXT NOT NULL,
    "deadheadMi" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ASSIGNED',
    "assignedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" DATETIME,
    "pickedUpAt" DATETIME,
    "deliveredAt" DATETIME,
    "snapshot" TEXT NOT NULL,
    CONSTRAINT "Assignment_loadId_fkey" FOREIGN KEY ("loadId") REFERENCES "Load" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Assignment_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Assignment_truckId_fkey" FOREIGN KEY ("truckId") REFERENCES "Truck" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "HosSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "driverId" TEXT NOT NULL,
    "capturedAt" DATETIME NOT NULL,
    "drivingSinceReset" REAL NOT NULL,
    "onDutyWindowElapsed" REAL NOT NULL,
    "drivingSinceLastBreak" REAL NOT NULL,
    "cycleHours" REAL NOT NULL,
    "currentStatus" TEXT NOT NULL,
    "nextResetAvailableAt" DATETIME NOT NULL,
    "adverseConditionsActive" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "HosSnapshot_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TelemetryEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "driverId" TEXT NOT NULL,
    "truckId" TEXT NOT NULL,
    "eventSequenceId" TEXT NOT NULL,
    "eventRecordStatus" INTEGER NOT NULL,
    "eventRecordOrigin" INTEGER NOT NULL,
    "eventType" INTEGER NOT NULL,
    "eventCode" INTEGER NOT NULL,
    "eventDate" TEXT NOT NULL,
    "eventTime" TEXT NOT NULL,
    "capturedAt" DATETIME NOT NULL,
    "accumulatedMiles" REAL,
    "elapsedEngineHours" REAL,
    "lat" REAL,
    "lon" REAL,
    "latSentinel" TEXT,
    "distanceSinceLastFix" INTEGER NOT NULL DEFAULT 0,
    "malfDiagCode" TEXT,
    "malfunctionFlag" BOOLEAN NOT NULL DEFAULT false,
    "diagnosticFlag" BOOLEAN NOT NULL DEFAULT false,
    "eventDataCheck" TEXT NOT NULL,
    "lineDataCheck" TEXT NOT NULL,
    CONSTRAINT "TelemetryEvent_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TelemetryEvent_truckId_fkey" FOREIGN KEY ("truckId") REFERENCES "Truck" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "subjectType" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "payload" TEXT NOT NULL,
    "firedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ackedAt" DATETIME
);

-- CreateTable
CREATE TABLE "CostSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scope" TEXT NOT NULL,
    "scopeId" TEXT NOT NULL,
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
    "rpm" REAL NOT NULL,
    "marginPerMile" REAL NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "driverId" TEXT,
    "truckId" TEXT,
    CONSTRAINT "CostSnapshot_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "CostSnapshot_truckId_fkey" FOREIGN KEY ("truckId") REFERENCES "Truck" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FuelPurchase" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "truckId" TEXT NOT NULL,
    "purchasedAt" DATETIME NOT NULL,
    "station" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "gallons" REAL NOT NULL,
    "pricePerGal" REAL NOT NULL,
    "total" REAL NOT NULL,
    CONSTRAINT "FuelPurchase_truckId_fkey" FOREIGN KEY ("truckId") REFERENCES "Truck" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RouteSegment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "loadId" TEXT NOT NULL,
    "index" INTEGER NOT NULL,
    "fromLat" REAL NOT NULL,
    "fromLon" REAL NOT NULL,
    "toLat" REAL NOT NULL,
    "toLon" REAL NOT NULL,
    "distanceMi" REAL NOT NULL,
    "corridor" TEXT,
    "tolls" REAL NOT NULL DEFAULT 0,
    "corridorCostIdx" REAL NOT NULL DEFAULT 1.0,
    CONSTRAINT "RouteSegment_loadId_fkey" FOREIGN KEY ("loadId") REFERENCES "Load" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "loadId" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "issuedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'ISSUED',
    CONSTRAINT "Invoice_loadId_fkey" FOREIGN KEY ("loadId") REFERENCES "Load" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Driver_eldUsername_key" ON "Driver"("eldUsername");

-- CreateIndex
CREATE UNIQUE INDEX "Truck_vin_key" ON "Truck"("vin");

-- CreateIndex
CREATE UNIQUE INDEX "Load_refNumber_key" ON "Load"("refNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Assignment_loadId_key" ON "Assignment"("loadId");

-- CreateIndex
CREATE INDEX "HosSnapshot_driverId_capturedAt_idx" ON "HosSnapshot"("driverId", "capturedAt");

-- CreateIndex
CREATE INDEX "TelemetryEvent_driverId_capturedAt_idx" ON "TelemetryEvent"("driverId", "capturedAt");

-- CreateIndex
CREATE INDEX "TelemetryEvent_truckId_capturedAt_idx" ON "TelemetryEvent"("truckId", "capturedAt");

-- CreateIndex
CREATE INDEX "CostSnapshot_scope_scopeId_periodStart_idx" ON "CostSnapshot"("scope", "scopeId", "periodStart");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_loadId_key" ON "Invoice"("loadId");
