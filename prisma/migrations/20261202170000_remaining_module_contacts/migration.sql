CREATE UNIQUE INDEX "TransportVehicle_schoolId_id_key" ON "TransportVehicle"("schoolId","id");
ALTER TABLE "EncryptedModuleContact" ADD COLUMN "transportVehicleId" TEXT;
ALTER TABLE "EncryptedModuleContact" ADD CONSTRAINT "EncryptedModuleContact_schoolId_transportVehicleId_fkey" FOREIGN KEY ("schoolId","transportVehicleId") REFERENCES "TransportVehicle"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE UNIQUE INDEX "EncryptedModuleContact_schoolId_transportVehicleId_key" ON "EncryptedModuleContact"("schoolId","transportVehicleId");

CREATE UNIQUE INDEX "StudentHealthRecord_schoolId_id_key" ON "StudentHealthRecord"("schoolId","id");
ALTER TABLE "EncryptedModuleContact" ADD COLUMN "studentHealthRecordId" TEXT;
ALTER TABLE "EncryptedModuleContact" ADD CONSTRAINT "EncryptedModuleContact_schoolId_studentHealthRecordId_fkey" FOREIGN KEY ("schoolId","studentHealthRecordId") REFERENCES "StudentHealthRecord"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE UNIQUE INDEX "EncryptedModuleContact_schoolId_studentHealthRecordId_key" ON "EncryptedModuleContact"("schoolId","studentHealthRecordId");

CREATE UNIQUE INDEX "PickupAuthorization_schoolId_id_key" ON "PickupAuthorization"("schoolId","id");
ALTER TABLE "EncryptedModuleContact" ADD COLUMN "pickupAuthorizationId" TEXT;
ALTER TABLE "EncryptedModuleContact" ADD CONSTRAINT "EncryptedModuleContact_schoolId_pickupAuthorizationId_fkey" FOREIGN KEY ("schoolId","pickupAuthorizationId") REFERENCES "PickupAuthorization"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE UNIQUE INDEX "EncryptedModuleContact_schoolId_pickupAuthorizationId_key" ON "EncryptedModuleContact"("schoolId","pickupAuthorizationId");

CREATE UNIQUE INDEX "VisitorLog_schoolId_id_key" ON "VisitorLog"("schoolId","id");
ALTER TABLE "EncryptedModuleContact" ADD COLUMN "visitorLogId" TEXT;
ALTER TABLE "EncryptedModuleContact" ADD CONSTRAINT "EncryptedModuleContact_schoolId_visitorLogId_fkey" FOREIGN KEY ("schoolId","visitorLogId") REFERENCES "VisitorLog"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE UNIQUE INDEX "EncryptedModuleContact_schoolId_visitorLogId_key" ON "EncryptedModuleContact"("schoolId","visitorLogId");

CREATE UNIQUE INDEX "SupportTicket_schoolId_id_key" ON "SupportTicket"("schoolId","id");
ALTER TABLE "EncryptedModuleContact" ADD COLUMN "supportTicketId" TEXT;
ALTER TABLE "EncryptedModuleContact" ADD CONSTRAINT "EncryptedModuleContact_schoolId_supportTicketId_fkey" FOREIGN KEY ("schoolId","supportTicketId") REFERENCES "SupportTicket"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE UNIQUE INDEX "EncryptedModuleContact_schoolId_supportTicketId_key" ON "EncryptedModuleContact"("schoolId","supportTicketId");

CREATE UNIQUE INDEX "WhatsappRecipient_schoolId_id_key" ON "WhatsappRecipient"("schoolId","id");
ALTER TABLE "EncryptedModuleContact" ADD COLUMN "whatsappRecipientId" TEXT;
ALTER TABLE "EncryptedModuleContact" ADD CONSTRAINT "EncryptedModuleContact_schoolId_whatsappRecipientId_fkey" FOREIGN KEY ("schoolId","whatsappRecipientId") REFERENCES "WhatsappRecipient"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE UNIQUE INDEX "EncryptedModuleContact_schoolId_whatsappRecipientId_key" ON "EncryptedModuleContact"("schoolId","whatsappRecipientId");

ALTER TABLE "EncryptedModuleContact" DROP CONSTRAINT "EncryptedModuleContact_one_source";
ALTER TABLE "EncryptedModuleContact" ADD CONSTRAINT "EncryptedModuleContact_one_source" CHECK (num_nonnulls("teacherId","admissionApplicationId","admissionEnquiryId","transportVehicleId","studentHealthRecordId","pickupAuthorizationId","visitorLogId","supportTicketId","whatsappRecipientId") = 1);
