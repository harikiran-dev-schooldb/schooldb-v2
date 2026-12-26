-- CreateTable
CREATE TABLE "PtmSlot" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "startTime" VARCHAR(8) NOT NULL,
    "endTime" VARCHAR(8) NOT NULL,
    "location" VARCHAR(120),
    "meetingLink" VARCHAR(500),
    "capacity" INTEGER NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PtmSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PtmBooking" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "parentUserId" TEXT NOT NULL,
    "notes" VARCHAR(500),
    "status" VARCHAR(24) NOT NULL DEFAULT 'BOOKED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PtmBooking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportCheckIn" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "routeId" TEXT NOT NULL,
    "stopName" VARCHAR(160) NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'ARRIVING',
    "note" VARCHAR(300),
    "recordedByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TransportCheckIn_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PtmSlot_schoolId_date_active_idx" ON "PtmSlot"("schoolId", "date", "active");
CREATE INDEX "PtmSlot_schoolId_teacherId_date_idx" ON "PtmSlot"("schoolId", "teacherId", "date");
CREATE UNIQUE INDEX "PtmBooking_slotId_studentId_key" ON "PtmBooking"("slotId", "studentId");
CREATE INDEX "PtmBooking_schoolId_studentId_status_idx" ON "PtmBooking"("schoolId", "studentId", "status");
CREATE INDEX "TransportCheckIn_schoolId_routeId_createdAt_idx" ON "TransportCheckIn"("schoolId", "routeId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "PtmSlot" ADD CONSTRAINT "PtmSlot_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PtmSlot" ADD CONSTRAINT "PtmSlot_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PtmBooking" ADD CONSTRAINT "PtmBooking_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PtmBooking" ADD CONSTRAINT "PtmBooking_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "PtmSlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PtmBooking" ADD CONSTRAINT "PtmBooking_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TransportCheckIn" ADD CONSTRAINT "TransportCheckIn_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TransportCheckIn" ADD CONSTRAINT "TransportCheckIn_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "TransportRoute"("id") ON DELETE CASCADE ON UPDATE CASCADE;
