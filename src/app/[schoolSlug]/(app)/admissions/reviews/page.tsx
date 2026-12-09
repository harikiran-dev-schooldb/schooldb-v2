import { AdmissionsRegister, type AdmissionsPageProps } from "@/features/admissions/AdmissionsRegister";

export default function AdmissionReviewsPage(props: AdmissionsPageProps) {
  return <AdmissionsRegister {...props} reviewRoute />;
}
