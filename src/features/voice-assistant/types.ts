export const VOICE_PERSONA_IDS = ["jarvis", "ultron", "siri"] as const;
export type VoicePersonaId = (typeof VOICE_PERSONA_IDS)[number];

export type VoicePersonaConfig = {
  id: VoicePersonaId;
  label: string;
  tagline: string;
  voiceName: string;
  toneClass: string;
  stylePrompt: string;
};

export const VOICE_PERSONAS: Record<VoicePersonaId, VoicePersonaConfig> = {
  jarvis: {
    id: "jarvis",
    label: "Jarvis",
    tagline: "Calm, composed executive briefing",
    voiceName: "Puck",
    toneClass:
      "bg-primary/10 text-primary ring-primary/20",
    stylePrompt:
      "Adopt a calm, articulate, composed executive-assistant persona inspired by Jarvis. Address the administrator respectfully, stay concise and analytical, and deliver metrics clearly without filler.",
  },
  ultron: {
    id: "ultron",
    label: "Ultron",
    tagline: "Sharp, direct, high-precision ops",
    voiceName: "Charon",
    toneClass:
      "bg-amber-50 text-amber-700 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/25",
    stylePrompt:
      "Adopt a crisp, decisive, high-precision operational persona. Be ultra-direct, highlight bottlenecks and overdue metrics immediately, and keep every response tight and authoritative while remaining helpful and professional.",
  },
  siri: {
    id: "siri",
    label: "Siri",
    tagline: "Fast, friendly, everyday commands",
    voiceName: "Kore",
    toneClass:
      "bg-emerald-50 text-emerald-700 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/25",
    stylePrompt:
      "Adopt a warm, friendly, snappy voice-assistant persona inspired by Siri. Keep answers short, conversational, and easy to follow aloud.",
  },
};

export const VOICE_TOOL_NAMES = [
  "get_school_overview",
  "get_attendance_summary",
  "get_fee_summary",
  "get_student_strength",
  "get_pending_workflows",
] as const;

export type VoiceToolName = (typeof VOICE_TOOL_NAMES)[number];

export type GeminiFunctionDeclaration = {
  name: VoiceToolName;
  description: string;
  parameters: {
    type: "OBJECT";
    properties: Record<string, { type: string; description: string }>;
    required?: string[];
  };
};

export const VOICE_TOOL_DECLARATIONS: GeminiFunctionDeclaration[] = [
  {
    name: "get_school_overview",
    description:
      "Get an authorized executive overview of the school for the active academic year: student strength, attendance percentage, fees collected and outstanding, admissions status, and open workflows.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "get_attendance_summary",
    description:
      "Get school attendance percentage, count of students below the school threshold, configured threshold, and total recorded attendance sessions.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "get_fee_summary",
    description:
      "Get fee collection totals, outstanding academic-year fee balance, collection efficiency, and overdue installment count.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "get_student_strength",
    description:
      "Get total active enrolled students and enrollment counts broken down by class.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "get_pending_workflows",
    description:
      "Get counts of open strategic workflows, overdue workflows, and open early-warning student interventions requiring attention.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
];

export type VoiceSessionPayload = {
  token: string;
  websocketUrl: string;
  model: string;
  persona: VoicePersonaId;
  voiceName: string;
  systemInstruction: string;
  tools: GeminiFunctionDeclaration[];
  expiresAt: string;
  schoolName: string;
};

export type VoiceToolExecutionResult = {
  tool: VoiceToolName;
  ok: boolean;
  summary: string;
  data: Record<string, unknown>;
};
