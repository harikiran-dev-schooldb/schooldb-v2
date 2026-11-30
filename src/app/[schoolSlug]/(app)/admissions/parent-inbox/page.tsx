import { AdmissionIntake, type IntakeProps } from "@/features/admissions/AdmissionIntake";
export default function Page(props:IntakeProps) { return <AdmissionIntake {...props} fixedView="parent-inbox" />; }
