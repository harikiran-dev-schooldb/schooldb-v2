export type BoardTemplateKey = "CBSE" | "ICSE" | "STATE_BOARD";

export type BoardStarterTemplate = {
  key: BoardTemplateKey;
  name: string;
  code: string;
  tagline: string;
  branches: Array<{ name: string; code: string; displayOrder: number }>;
  classes: Array<{ name: string; code: string; branchCode: string; displayOrder: number }>;
  sections: string[];
  subjects: Array<{
    name: string;
    code: string;
    type: "SCHOLASTIC" | "CO_SCHOLASTIC";
    displayOrder: number;
  }>;
  periods: Array<{ name: string; startTime: string; endTime: string; displayOrder: number }>;
  feeCategories: Array<{ name: string; code: string; description: string }>;
};

const COMMON_BRANCHES: BoardStarterTemplate["branches"] = [
  { name: "Pre-Primary", code: "PRE", displayOrder: 1 },
  { name: "Primary", code: "PRI", displayOrder: 2 },
  { name: "Middle", code: "MID", displayOrder: 3 },
  { name: "High School", code: "HS", displayOrder: 4 },
];

const COMMON_CLASSES: BoardStarterTemplate["classes"] = [
  { name: "PRE KG", code: "PKG", branchCode: "PRE", displayOrder: 1 },
  { name: "LKG", code: "LKG", branchCode: "PRE", displayOrder: 2 },
  { name: "UKG", code: "UKG", branchCode: "PRE", displayOrder: 3 },
  { name: "I", code: "1", branchCode: "PRI", displayOrder: 4 },
  { name: "II", code: "2", branchCode: "PRI", displayOrder: 5 },
  { name: "III", code: "3", branchCode: "PRI", displayOrder: 6 },
  { name: "IV", code: "4", branchCode: "PRI", displayOrder: 7 },
  { name: "V", code: "5", branchCode: "PRI", displayOrder: 8 },
  { name: "VI", code: "6", branchCode: "MID", displayOrder: 9 },
  { name: "VII", code: "7", branchCode: "MID", displayOrder: 10 },
  { name: "VIII", code: "8", branchCode: "MID", displayOrder: 11 },
  { name: "IX", code: "9", branchCode: "HS", displayOrder: 12 },
  { name: "X", code: "10", branchCode: "HS", displayOrder: 13 },
];

const COMMON_PERIODS: BoardStarterTemplate["periods"] = [
  { name: "Period 1", startTime: "09:00", endTime: "09:45", displayOrder: 1 },
  { name: "Period 2", startTime: "09:45", endTime: "10:30", displayOrder: 2 },
  { name: "Period 3", startTime: "10:45", endTime: "11:30", displayOrder: 3 },
  { name: "Period 4", startTime: "11:30", endTime: "12:15", displayOrder: 4 },
  { name: "Period 5", startTime: "12:55", endTime: "13:40", displayOrder: 5 },
  { name: "Period 6", startTime: "13:40", endTime: "14:25", displayOrder: 6 },
  { name: "Period 7", startTime: "14:25", endTime: "15:10", displayOrder: 7 },
  { name: "Period 8", startTime: "15:10", endTime: "15:50", displayOrder: 8 },
];

const COMMON_FEE_CATEGORIES: BoardStarterTemplate["feeCategories"] = [
  { name: "Tuition Fee", code: "TUITION", description: "Regular academic tuition fee" },
  { name: "Transport Fee", code: "TRANSPORT", description: "Optional school bus transport fee" },
  { name: "Exam Fee", code: "EXAM", description: "Assessment and examination fee" },
  { name: "Activity Fee", code: "ACTIVITY", description: "Sports, labs, and co-curricular activities" },
];

export const BOARD_STARTER_TEMPLATES: readonly BoardStarterTemplate[] = [
  {
    key: "CBSE",
    name: "CBSE",
    code: "CBSE",
    tagline: "NCERT structure · PRE KG to X · Sections A & B · 8 periods",
    branches: COMMON_BRANCHES,
    classes: COMMON_CLASSES,
    sections: ["A", "B"],
    subjects: [
      { name: "English", code: "ENG", type: "SCHOLASTIC", displayOrder: 1 },
      { name: "Hindi", code: "HIN", type: "SCHOLASTIC", displayOrder: 2 },
      { name: "Mathematics", code: "MAT", type: "SCHOLASTIC", displayOrder: 3 },
      { name: "Science", code: "SCI", type: "SCHOLASTIC", displayOrder: 4 },
      { name: "Social Science", code: "SST", type: "SCHOLASTIC", displayOrder: 5 },
      { name: "Computer Science", code: "CS", type: "SCHOLASTIC", displayOrder: 6 },
      { name: "General Knowledge", code: "GK", type: "CO_SCHOLASTIC", displayOrder: 7 },
      { name: "Physical Education", code: "PE", type: "CO_SCHOLASTIC", displayOrder: 8 },
      { name: "Art & Craft", code: "ART", type: "CO_SCHOLASTIC", displayOrder: 9 },
    ],
    periods: COMMON_PERIODS,
    feeCategories: COMMON_FEE_CATEGORIES,
  },
  {
    key: "ICSE",
    name: "ICSE",
    code: "ICSE",
    tagline: "CISCE structure · Physics/Chem/Bio · PRE KG to X · Sections A & B",
    branches: COMMON_BRANCHES,
    classes: COMMON_CLASSES,
    sections: ["A", "B"],
    subjects: [
      { name: "English Literature", code: "ENG-LIT", type: "SCHOLASTIC", displayOrder: 1 },
      { name: "English Language", code: "ENG-LAN", type: "SCHOLASTIC", displayOrder: 2 },
      { name: "Mathematics", code: "MAT", type: "SCHOLASTIC", displayOrder: 3 },
      { name: "Physics", code: "PHY", type: "SCHOLASTIC", displayOrder: 4 },
      { name: "Chemistry", code: "CHE", type: "SCHOLASTIC", displayOrder: 5 },
      { name: "Biology", code: "BIO", type: "SCHOLASTIC", displayOrder: 6 },
      { name: "History & Civics", code: "HIS", type: "SCHOLASTIC", displayOrder: 7 },
      { name: "Geography", code: "GEO", type: "SCHOLASTIC", displayOrder: 8 },
      { name: "Computer Applications", code: "CA", type: "SCHOLASTIC", displayOrder: 9 },
      { name: "Second Language", code: "L2", type: "SCHOLASTIC", displayOrder: 10 },
      { name: "Physical Education", code: "PE", type: "CO_SCHOLASTIC", displayOrder: 11 },
    ],
    periods: COMMON_PERIODS,
    feeCategories: COMMON_FEE_CATEGORIES,
  },
  {
    key: "STATE_BOARD",
    name: "State Board",
    code: "STATE",
    tagline: "State syllabus · Regional languages · PRE KG to X · Sections A & B",
    branches: COMMON_BRANCHES,
    classes: COMMON_CLASSES,
    sections: ["A", "B"],
    subjects: [
      { name: "First Language", code: "L1", type: "SCHOLASTIC", displayOrder: 1 },
      { name: "English", code: "ENG", type: "SCHOLASTIC", displayOrder: 2 },
      { name: "Hindi", code: "HIN", type: "SCHOLASTIC", displayOrder: 3 },
      { name: "Mathematics", code: "MAT", type: "SCHOLASTIC", displayOrder: 4 },
      { name: "General Science", code: "SCI", type: "SCHOLASTIC", displayOrder: 5 },
      { name: "Social Studies", code: "SOC", type: "SCHOLASTIC", displayOrder: 6 },
      { name: "Computer Basics", code: "COMP", type: "CO_SCHOLASTIC", displayOrder: 7 },
      { name: "Physical Education", code: "PE", type: "CO_SCHOLASTIC", displayOrder: 8 },
    ],
    periods: COMMON_PERIODS,
    feeCategories: COMMON_FEE_CATEGORIES,
  },
];

export function getBoardStarterTemplate(key: string): BoardStarterTemplate | undefined {
  return BOARD_STARTER_TEMPLATES.find((template) => template.key === key);
}
