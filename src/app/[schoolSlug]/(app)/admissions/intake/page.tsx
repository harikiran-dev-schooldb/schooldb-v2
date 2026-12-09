import {
  AdmissionIntake,
  type IntakeProps,
} from "@/features/admissions/AdmissionIntake";

export default function IntakePage(props: IntakeProps) {
  return <AdmissionIntake {...props} />;
}
