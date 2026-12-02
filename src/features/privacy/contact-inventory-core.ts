import { CONTACT_MIGRATION_FIELDS } from "./contact-migration-core.ts";

// Fixed identifiers only. Never accept model or column names from a request.
// Counts cover explicit contact columns, not arbitrary text, JSON, logs or backups.
export const SCHOOL_CONTACT_INVENTORY = [
  { table: "Student", label: "Students", fields: CONTACT_MIGRATION_FIELDS, required: [] },
  { table: "Teacher", label: "Staff", fields: ["phone", "alternatePhone", "email", "address", "city", "district", "state", "pincode"], required: [] },
  { table: "AdmissionApplication", label: "Admission applications", fields: ["fatherPhone", "motherPhone", "guardianPhone", "email", "address", "city", "district", "state", "pincode"], required: [] },
  { table: "AdmissionEnquiry", label: "Admission enquiries", fields: ["mobile"], required: ["mobile"] },
  { table: "TransportVehicle", label: "Transport", fields: ["driverPhone", "attendantPhone"], required: ["driverPhone"] },
  { table: "StudentHealthRecord", label: "Health", fields: ["emergencyContact", "emergencyPhone", "physicianPhone"], required: [] },
  { table: "PickupAuthorization", label: "Pickup authorization", fields: ["phone"], required: ["phone"] },
  { table: "VisitorLog", label: "Visitors", fields: ["phone"], required: ["phone"] },
  { table: "SupportTicket", label: "Support", fields: ["parentPhone"], required: [] },
  { table: "WhatsappRecipient", label: "WhatsApp recipients", fields: ["phone", "recipientName"], required: ["phone", "recipientName"] },
] as const;

export const IDENTITY_CONTACT_INVENTORY = [
  { table: "Membership", label: "School login emails", fields: ["loginEmail"], required: [], scope: "school" },
  { table: "User", label: "Shared account identities", fields: ["email", "phone"], required: ["email"], scope: "membership" },
] as const;

export const CONTACT_INVENTORY = [...SCHOOL_CONTACT_INVENTORY, ...IDENTITY_CONTACT_INVENTORY] as const;
export type ContactInventoryRow = {
  table: string; label: string; totalRecords: number; plaintextRecords: number;
  requiredFields: string[]; identityDependency: boolean;
};

export function contactInventorySummary(rows: readonly ContactInventoryRow[]) {
  return {
    trackedModules: rows.length,
    rowsWithContactFields: rows.reduce((total, row) => total + row.plaintextRecords, 0),
    modulesWithRequiredFields: rows.filter(row => row.requiredFields.length > 0).length,
    // Even zero explicit columns cannot prove free-text, backup or login safety.
    cutoverReady: false as const,
  };
}
