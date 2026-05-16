import "server-only";

import { columnLetterToIndex0, scanDataRange } from "@/config/activity-schema";
import type { LogEntry, LogFormValues } from "@/config/log-schema";
import {
  dateFromLoggedAt,
  logFormToEntry,
} from "@/config/log-schema";
import { google } from "googleapis";

function getEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable: ${name}`);
  return v;
}

function getSheetsTab(): string {
  return process.env.GOOGLE_SHEET_TAB?.trim() || "Sheet1";
}

/** Rows 1..N are not scanned (e.g. header row). Use 0 if data starts at row 1. */
function getHeaderRowCount(): number {
  const raw = process.env.GOOGLE_SHEET_HEADER_ROWS?.trim();
  if (raw === undefined || raw === "") return 1;
  const n = Number.parseInt(raw, 10);
  if (Number.isNaN(n) || n < 0) return 1;
  return Math.min(n, 500);
}

function getSpreadsheetId(): string {
  return getEnv("GOOGLE_SHEET_ID");
}

function extractGoogleApiErrorMessage(err: unknown): string {
  if (typeof err !== "object" || err === null) {
    return err === undefined ? "Unknown error" : String(err);
  }
  const o = err as {
    message?: unknown;
    response?: { data?: unknown };
    errors?: Array<{ message?: string }>;
  };
  const data = o.response?.data as
    | { error?: { message?: string } }
    | undefined;
  const nested = data?.error?.message;
  if (typeof nested === "string" && nested.trim()) return nested;
  const first = o.errors?.[0]?.message;
  if (typeof first === "string" && first.trim()) return first;
  if (typeof o.message === "string" && o.message.trim()) return o.message;
  return "Google Sheets request failed";
}

function getServiceAccountClientEmail(): string | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw?.trim()) return null;
  try {
    const creds = JSON.parse(raw) as { client_email?: string };
    const em = creds.client_email;
    return typeof em === "string" && em.includes("@") ? em : null;
  } catch {
    return null;
  }
}

export function formatGoogleSheetsError(err: unknown): string {
  const raw = extractGoogleApiErrorMessage(err);
  const lowered = raw.toLowerCase();

  const isPermissionDenied =
    lowered.includes("does not have permission") ||
    lowered.includes("permission_denied") ||
    lowered.includes("insufficient authentication scopes") ||
    lowered.includes("insufficientpermissions") ||
    lowered.includes("forbidden");

  if (!isPermissionDenied) {
    return raw;
  }

  const email = getServiceAccountClientEmail();
  const sheetId = process.env.GOOGLE_SHEET_ID?.trim() ?? "";

  const shareLine = email
    ? `Share the spreadsheet (ID ${sheetId}) with ${email} as Editor.`
    : `Share this spreadsheet as Editor with the service account listed as client_email in GOOGLE_SERVICE_ACCOUNT_JSON.`;

  return [
    `${raw}`,
    `${shareLine} In Google Cloud, enable “Google Sheets API” for that service account's project.`,
    "If this file lives in a shared drive, add the service account to that drive.",
  ].join(" ");
}

export function getSheetsClient() {
  const raw = getEnv("GOOGLE_SERVICE_ACCOUNT_JSON");
  let credentials: Record<string, unknown>;
  try {
    credentials = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON must be valid JSON");
  }

  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  return google.sheets({ version: "v4", auth });
}

function parseDetails(raw: string | undefined): Record<string, string> {
  if (!raw?.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v !== undefined && v !== null) out[k] = String(v);
    }
    return out;
  } catch {
    return { note: raw };
  }
}

function rowToLogEntry(row: string[], rowIndex: number): LogEntry | null {
  const loggedAt = row[columnLetterToIndex0("A")];
  if (!loggedAt?.trim()) return null;
  return {
    rowIndex,
    loggedAt: String(loggedAt),
    action: String(row[columnLetterToIndex0("B")] ?? ""),
    category: String(row[columnLetterToIndex0("C")] ?? ""),
    details: parseDetails(row[columnLetterToIndex0("D")]),
  };
}

function entryToRow(entry: Omit<LogEntry, "rowIndex">): string[] {
  return [
    entry.loggedAt,
    entry.action,
    entry.category,
    JSON.stringify(entry.details),
  ];
}

function loggedAtMatchesDate(loggedAt: string, date: string): boolean {
  const normalized = String(loggedAt).trim();
  if (normalized.startsWith(date)) return true;
  if (normalized.length >= 10 && normalized.slice(0, 10) === date) return true;
  return normalized === date;
}

async function fetchAllRows(): Promise<{ rows: string[][]; skip: number }> {
  const sheets = getSheetsClient();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: getSpreadsheetId(),
    range: scanDataRange(getSheetsTab()),
    majorDimension: "ROWS",
  });
  return { rows: res.data.values ?? [], skip: getHeaderRowCount() };
}

/** All log entries for a calendar day (YYYY-MM-DD), oldest first. */
export async function getLogsForDate(date: string): Promise<LogEntry[]> {
  const { rows, skip } = await fetchAllRows();
  const out: LogEntry[] = [];
  for (let i = skip; i < rows.length; i++) {
    const entry = rowToLogEntry(rows[i] as string[], i + 1);
    if (entry && loggedAtMatchesDate(entry.loggedAt, date)) {
      out.push(entry);
    }
  }
  return out;
}

/** Append a new log row at the bottom of the sheet. */
export async function appendLogEntry(
  values: LogFormValues
): Promise<LogEntry> {
  const sheets = getSheetsClient();
  const entry = logFormToEntry(values);
  const { rows } = await fetchAllRows();
  await sheets.spreadsheets.values.append({
    spreadsheetId: getSpreadsheetId(),
    range: scanDataRange(getSheetsTab()),
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [entryToRow(entry)] },
  });

  const date = dateFromLoggedAt(values.loggedAt);
  const logs = await getLogsForDate(date);
  const last = logs[logs.length - 1];
  if (last) return last;
  return { rowIndex: rows.length + 1, ...entry };
}
