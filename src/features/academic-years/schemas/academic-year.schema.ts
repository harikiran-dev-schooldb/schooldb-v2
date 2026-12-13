import { z } from "zod";

export const ATTENDANCE_MODES = [
  "ONCE_DAILY",
  "MORNING_AFTERNOON",
  "EVERY_PERIOD",
] as const;

export const academicYearSchema = z.object({
  name: z.string().min(1, "Academic year is required"),

  startDate: z.iso.date(),

  endDate: z.iso.date(),

  attendanceMode: z.enum(ATTENDANCE_MODES),
}).refine(value => value.startDate <= value.endDate, { path: ["endDate"], message: "End date must not precede start date." });

export type AcademicYearFormInput = z.input<
  typeof academicYearSchema
>;

export type AcademicYearFormOutput = z.output<
  typeof academicYearSchema
>;