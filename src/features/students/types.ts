export type StudentListItem = {
  id: string;
  admissionNo: string;
  fullName: string | null;
  gender: "MALE" | "FEMALE" | "OTHER";
  dob: string | null;
  bloodGroup: string | null;
  rollNo: string | null;
  isRte: boolean;
  phone: string | null;
  fatherName: string | null;
  className: string | null;
  sectionName: string | null;
  status:
    | "ACTIVE"
    | "INACTIVE"
    | "TC_ISSUED"
    | "NOT_COMING"
    | "DROPPED"
    | "ALUMNI";
};
