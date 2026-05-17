import { z } from "zod";

/** Sheet: A = loggedAt, B = action, C = category, D = details (JSON) */
export const LOG_SHEET_COLUMNS = {
  loggedAt: "A",
  action: "B",
  category: "C",
  details: "D",
} as const;

export const LOG_ACTIONS = [
  "Sleep",
  "Activity",
  "Poti",
  "Health issue",
  "Food",
  "Medicine",
] as const;

export const SLEEP_CHIPS = ["Wakeup", "Bed time"] as const;

export const HEALTH_CHIPS = [
  "Tummy pain",
  "Cold",
  "Cough",
  "Fever",
  "Ear pain",
] as const;

export type LogAction = (typeof LOG_ACTIONS)[number];

export const ACTIVITY_CHIPS = [
  "Exercise",
  "Yoga",
  "Medication",
  "Cricket",
  "TT",
  "PlayTime",
] as const;

export const FOOD_CHIPS = [
  "Breakfast",
  "Lunch",
  "Dinner",
  "Water",
  "Others",
] as const;

export const POTI_CONSISTENCY = ["Hard", "Soft", "Loose", "Watery"] as const;
export const POTI_COMPLETION = ["Fully", "Partially"] as const;
export const YES_NO = ["Yes", "No"] as const;

const DATETIME_LOCAL_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** Parts from `datetime-local` (YYYY-MM-DDTHH:mm), no timezone. */
export function parseDatetimeLocal(v: string): {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
} | null {
  const normalized = v.trim().includes("T")
    ? v.trim()
    : v.trim().replace(" ", "T");
  const m = DATETIME_LOCAL_RE.exec(normalized);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hours = Number(m[4]);
  const minutes = Number(m[5]);
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hours > 23 ||
    minutes > 59
  ) {
    return null;
  }
  return { year, month, day, hours, minutes };
}

/**
 * Instant (ms) for a wall-clock `datetime-local` value.
 * `timezoneOffsetMinutes` matches `Date.getTimezoneOffset()` (e.g. -330 for IST).
 */
export function parseLoggedAtInstant(
  v: string,
  timezoneOffsetMinutes: number
): number {
  const parts = parseDatetimeLocal(v);
  if (!parts) return NaN;
  return (
    Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hours,
      parts.minutes
    ) +
    timezoneOffsetMinutes * 60_000
  );
}

export function isLoggedAtInFuture(
  loggedAt: string,
  timezoneOffsetMinutes = new Date().getTimezoneOffset(),
  nowMs = Date.now()
): boolean {
  const ms = parseLoggedAtInstant(loggedAt, timezoneOffsetMinutes);
  return Number.isNaN(ms) || ms > nowMs;
}

function loggedAtSchema(timezoneOffsetMinutes: number) {
  return z
    .string()
    .min(1, "Date & time is required")
    .refine(
      (v) => !Number.isNaN(parseLoggedAtInstant(v, timezoneOffsetMinutes)),
      { message: "Invalid date & time" }
    )
    .refine(
      (v) => !isLoggedAtInFuture(v, timezoneOffsetMinutes),
      { message: "Date & time cannot be in the future" }
    );
}

const categorySchema = z.string().min(1, "Select an option");
const additionalCommentsSchema = z.string().optional();

export function buildLogFormSchema(timezoneOffsetMinutes: number) {
  const loggedAt = loggedAtSchema(timezoneOffsetMinutes);
  return z.discriminatedUnion("action", [
  z.object({
    loggedAt: loggedAt,
    action: z.literal("Sleep"),
    category: z.enum(SLEEP_CHIPS, { message: "Select Wakeup or Bed time" }),
    additionalComments: additionalCommentsSchema,
  }),
  z.object({
    loggedAt: loggedAt,
    action: z.literal("Activity"),
    category: categorySchema,
    durationMinutes: z
      .string()
      .min(1, "Enter how long (minutes)")
      .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
        message: "Enter a valid number of minutes",
      }),
    additionalComments: additionalCommentsSchema,
  }),
  z.object({
    loggedAt: loggedAt,
    action: z.literal("Food"),
    category: categorySchema,
    foodDescription: z.string().min(1, "What did they have?"),
    additionalComments: additionalCommentsSchema,
  }),
  z.object({
    loggedAt: loggedAt,
    action: z.literal("Poti"),
    consistency: z.enum(POTI_CONSISTENCY),
    completion: z.enum(POTI_COMPLETION),
    painComplaint: z.enum(YES_NO),
    painNotes: z.string().optional(),
    potiDurationMinutes: z
      .string()
      .min(1, "How long did they sit?")
      .refine((v) => !Number.isNaN(Number(v)) && Number(v) >= 0, {
        message: "Enter minutes",
      }),
    additionalComments: additionalCommentsSchema,
  }),
  z.object({
    loggedAt: loggedAt,
    action: z.literal("Health issue"),
    category: z.enum(HEALTH_CHIPS, { message: "Select a health issue" }),
    severity: z
      .string()
      .min(1, "Select severity")
      .refine((v) => {
        const n = Number(v);
        return !Number.isNaN(n) && n >= 1 && n <= 5;
      }, "Severity must be 1–5"),
    durationMinutes: z
      .string()
      .min(1, "How long? (minutes)")
      .refine((v) => !Number.isNaN(Number(v)) && Number(v) >= 0, {
        message: "Enter minutes",
      }),
    medication: z.string().min(1, "Medication taken?"),
    additionalComments: additionalCommentsSchema,
  }),
  z.object({
    loggedAt: loggedAt,
    action: z.literal("Medicine"),
    medicineFor: z.string().min(1, "Medicine for what?"),
    medicineType: z.string().min(1, "Medicine type"),
    additionalComments: additionalCommentsSchema,
  }),
]);
}

/** Client-side schema using the browser's local timezone. */
export const logFormSchema = buildLogFormSchema(new Date().getTimezoneOffset());

export type LogFormValues = z.infer<typeof logFormSchema>;

export type LogEntry = {
  rowIndex: number;
  loggedAt: string;
  action: string;
  category: string;
  details: Record<string, string>;
};

export function emptyLogFormDefaults(): {
  loggedAt: string;
  action: LogAction | "";
  category: string;
  durationMinutes: string;
  foodDescription: string;
  consistency: (typeof POTI_CONSISTENCY)[number] | "";
  completion: (typeof POTI_COMPLETION)[number] | "";
  painComplaint: (typeof YES_NO)[number] | "";
  painNotes: string;
  potiDurationMinutes: string;
  severity: string;
  medication: string;
  medicineFor: string;
  medicineType: string;
  additionalComments: string;
} {
  return {
    loggedAt: nowForDatetimeLocal(),
    action: "",
    category: "",
    additionalComments: "",
    durationMinutes: "",
    foodDescription: "",
    consistency: "",
    completion: "",
    painComplaint: "",
    painNotes: "",
    potiDurationMinutes: "",
    severity: "",
    medication: "",
    medicineFor: "",
    medicineType: "",
  };
}

/** `datetime-local` value in local timezone: YYYY-MM-DDTHH:mm */
export function nowForDatetimeLocal(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function dateFromLoggedAt(loggedAt: string): string {
  return loggedAt.slice(0, 10);
}

function withAdditionalComments(
  entry: Omit<LogEntry, "rowIndex">,
  comments?: string
): Omit<LogEntry, "rowIndex"> {
  const text = comments?.trim();
  if (!text) return entry;
  return {
    ...entry,
    details: { ...entry.details, additionalComments: text },
  };
}

export function logFormToEntry(values: LogFormValues): Omit<LogEntry, "rowIndex"> {
  const base = {
    loggedAt: values.loggedAt,
    action: values.action,
    category: "",
    details: {} as Record<string, string>,
  };
  const comments = values.additionalComments;

  switch (values.action) {
    case "Sleep":
      return withAdditionalComments(
        { ...base, category: values.category },
        comments
      );
    case "Activity":
      return withAdditionalComments(
        {
          ...base,
          category: values.category,
          details: { durationMinutes: values.durationMinutes },
        },
        comments
      );
    case "Food":
      return withAdditionalComments(
        {
          ...base,
          category: values.category,
          details: { foodDescription: values.foodDescription },
        },
        comments
      );
    case "Poti":
      return withAdditionalComments(
        {
          ...base,
          details: {
            consistency: values.consistency,
            completion: values.completion,
            painComplaint: values.painComplaint,
            ...(values.painNotes?.trim()
              ? { painNotes: values.painNotes.trim() }
              : {}),
            potiDurationMinutes: values.potiDurationMinutes,
          },
        },
        comments
      );
    case "Health issue":
      return withAdditionalComments(
        {
          ...base,
          category: values.category,
          details: {
            severity: values.severity,
            durationMinutes: values.durationMinutes,
            medication: values.medication,
          },
        },
        comments
      );
    case "Medicine":
      return withAdditionalComments(
        {
          ...base,
          details: {
            medicineFor: values.medicineFor,
            medicineType: values.medicineType,
          },
        },
        comments
      );
    default:
      return base;
  }
}

export function formatLogEntrySummary(entry: LogEntry): string {
  const parts: string[] = [];
  if (entry.category && entry.action !== "Sleep") parts.push(entry.category);
  const d = entry.details;
  if (d.durationMinutes) parts.push(`${d.durationMinutes} min`);
  if (d.foodDescription) parts.push(d.foodDescription);
  if (d.consistency) parts.push(d.consistency);
  if (d.completion) parts.push(d.completion);
  if (d.painComplaint === "Yes") {
    parts.push(d.painNotes ? `Pain: ${d.painNotes}` : "Pain");
  }
  if (d.potiDurationMinutes) parts.push(`Sat ${d.potiDurationMinutes} min`);
  if (d.severity) parts.push(`Severity ${d.severity}/5`);
  if (d.medication) parts.push(`Med: ${d.medication}`);
  if (d.medicineFor) parts.push(`For: ${d.medicineFor}`);
  if (d.medicineType) parts.push(d.medicineType);
  if (d.additionalComments) parts.push(d.additionalComments);
  return parts.length ? parts.join(" · ") : "—";
}

/** Feed title; maps legacy Wakeup/BedTime rows to Sleep. */
export function formatLogActionDisplay(entry: LogEntry): string {
  if (entry.action === "Sleep" && entry.category) {
    return `Sleep · ${entry.category}`;
  }
  if (entry.action === "Wakeup" || entry.action === "BedTime") {
    const label = entry.action === "BedTime" ? "Bed time" : entry.action;
    return `Sleep · ${label}`;
  }
  if (entry.action === "Health issue" && entry.category) {
    return `Health issue · ${entry.category}`;
  }
  if (entry.action === "Tummy Pain") {
    return "Health issue · Tummy pain";
  }
  return entry.action;
}

export function formatLogTime(loggedAt: string): string {
  const s = String(loggedAt).trim();
  if (s.includes("T")) {
    return s.split("T")[1]?.slice(0, 5) ?? "";
  }
  const space = s.indexOf(" ");
  if (space > 0) {
    return s.slice(space + 1, space + 6);
  }
  return "";
}

/** Reset action-specific fields; keep date/time and comments. */
export function formStateForActionChange(
  prev: ReturnType<typeof emptyLogFormDefaults>,
  action: LogAction | ""
): ReturnType<typeof emptyLogFormDefaults> {
  return {
    ...emptyLogFormDefaults(),
    loggedAt: prev.loggedAt,
    additionalComments: prev.additionalComments,
    action,
  };
}
