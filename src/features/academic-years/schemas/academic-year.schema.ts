import { z } from "zod";
import { calendarDate } from "../../../lib/form-validation.ts";

export const ATTENDANCE_MODES = [
  "ONCE_DAILY",
  "MORNING_AFTERNOON",
  "EVERY_PERIOD",
] as const;

export const academicYearSchema = z.object({
  name: z.string().min(1, "Academic year is required"),

  startDate: z.string().refine(value=>Boolean(calendarDate(value)),"Enter a valid start date."),

  endDate: z.string().refine(value=>Boolean(calendarDate(value)),"Enter a valid end date."),

  attendanceMode: z.enum(ATTENDANCE_MODES),
}).refine(value=>value.startDate<value.endDate,{path:["endDate"],message:"End date must be after start date."});

export type AcademicYearFormInput = z.input<
  typeof academicYearSchema
>;

export type AcademicYearFormOutput = z.output<
  typeof academicYearSchema
>;