"use server";

import {
  buildLogFormSchema,
  type LogEntry,
  type LogFormValues,
} from "@/config/log-schema";
import { auth } from "@/auth";
import {
  appendLogEntry,
  formatGoogleSheetsError,
  getLogsForDate,
} from "@/lib/google-sheets";

export type LoadLogsResult =
  | { ok: true; entries: LogEntry[] }
  | { ok: false; error: string };

export type SubmitLogResult =
  | { ok: true; entry: LogEntry }
  | { ok: false; error: string };

export async function loadLogsForDate(date: string): Promise<LoadLogsResult> {
  const session = await auth();
  if (!session?.user?.email) {
    return { ok: false, error: "Not signed in" };
  }
  try {
    const entries = await getLogsForDate(date);
    return { ok: true, entries };
  } catch (e) {
    return { ok: false, error: formatGoogleSheetsError(e) };
  }
}

export async function submitLogEntry(
  data: unknown,
  clientTimezoneOffsetMinutes: number
): Promise<SubmitLogResult> {
  const session = await auth();
  if (!session?.user?.email) {
    return { ok: false, error: "Not signed in" };
  }

  const parsed = buildLogFormSchema(clientTimezoneOffsetMinutes).safeParse(data);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  try {
    const entry = await appendLogEntry(parsed.data as LogFormValues);
    return { ok: true, entry };
  } catch (e) {
    return { ok: false, error: formatGoogleSheetsError(e) };
  }
}
