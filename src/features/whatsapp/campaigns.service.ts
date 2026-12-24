import { findAutomaticWhatsappCampaigns } from "./repository";

export async function listAutomaticWhatsappCampaigns(schoolId: string) {
  return findAutomaticWhatsappCampaigns(schoolId);
}
