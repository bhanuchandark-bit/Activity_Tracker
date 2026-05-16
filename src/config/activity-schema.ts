import { LOG_SHEET_COLUMNS } from "@/config/log-schema";

/**
 * Sheet layout (tab `data`):
 * A = loggedAt (YYYY-MM-DDTHH:mm)
 * B = action
 * C = category (chip / sub-type)
 * D = details (JSON object)
 *
 * Optional header row: GOOGLE_SHEET_HEADER_ROWS (default 1). Use 0 if row 1 is data.
 */
export const SHEET_COLUMNS = LOG_SHEET_COLUMNS;

export const DATE_COLUMN = SHEET_COLUMNS.loggedAt;

/** 0-based index from A1 column letter (A → 0). Supports A–Z only. */
export function columnLetterToIndex0(letter: string): number {
  const u = letter.toUpperCase();
  if (!/^[A-Z]$/.test(u)) {
    throw new Error(`Unsupported sheetColumn "${letter}"; use A–Z.`);
  }
  return u.charCodeAt(0) - 65;
}

export function index0ToColumnLetter(index: number): string {
  if (index < 0 || index > 25) {
    throw new Error(`Column index ${index} out of supported A–Z range`);
  }
  return String.fromCharCode(65 + index);
}

const DATA_COLUMN_LETTERS = ["A", "B", "C", "D"] as const;

export function maxActivityColumnIndex(): number {
  return Math.max(
    ...DATA_COLUMN_LETTERS.map((l) => columnLetterToIndex0(l))
  );
}

/** Range for scanning all log columns (e.g. data!A:D). */
export function scanDataRange(tab: string): string {
  const end = index0ToColumnLetter(maxActivityColumnIndex());
  const safeTab = tab.includes(" ") ? `'${tab.replace(/'/g, "''")}'` : tab;
  return `${safeTab}!$A:$${end}`;
}
