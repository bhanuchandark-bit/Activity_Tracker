/**
 * Run: npx tsx scripts/validate-log-schema.ts
 */
import {
  formatLogActionDisplay,
  formatLogEntrySummary,
  formatLogTime,
  isLoggedAtInFuture,
  logFormSchema,
  logFormToEntry,
  nowForDatetimeLocal,
  parseLoggedAtInstant,
} from "../src/config/log-schema";

let passed = 0;
let failed = 0;

function assert(name: string, ok: boolean, detail?: string) {
  if (ok) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const now = nowForDatetimeLocal();
const past = "2020-01-01T08:00";
const future = "2099-12-31T23:59";

// --- validation cases ---
const validCases = [
  {
    name: "Sleep Wakeup",
    data: {
      loggedAt: now,
      action: "Sleep" as const,
      category: "Wakeup" as const,
    },
  },
  {
    name: "Sleep Bed time",
    data: {
      loggedAt: now,
      action: "Sleep" as const,
      category: "Bed time" as const,
      additionalComments: "Slept well",
    },
  },
  {
    name: "Activity",
    data: {
      loggedAt: now,
      action: "Activity" as const,
      category: "Exercise",
      durationMinutes: "30",
    },
  },
  {
    name: "Food",
    data: {
      loggedAt: now,
      action: "Food" as const,
      category: "Breakfast",
      foodDescription: "Dosa",
    },
  },
  {
    name: "Poti",
    data: {
      loggedAt: now,
      action: "Poti" as const,
      consistency: "Soft" as const,
      completion: "Fully" as const,
      painComplaint: "No" as const,
      potiDurationMinutes: "10",
    },
  },
  {
    name: "Health issue",
    data: {
      loggedAt: now,
      action: "Health issue" as const,
      category: "Tummy pain" as const,
      severity: "3",
      durationMinutes: "15",
      medication: "None",
    },
  },
  {
    name: "Medicine",
    data: {
      loggedAt: now,
      action: "Medicine" as const,
      medicineFor: "Fever",
      medicineType: "Syrup",
    },
  },
];

for (const c of validCases) {
  const r = logFormSchema.safeParse(c.data);
  assert(`${c.name} validates`, r.success, r.success ? undefined : JSON.stringify(r.error.issues));
  if (r.success) {
    const entry = logFormToEntry(r.data);
    assert(`${c.name} logFormToEntry action`, entry.action === c.data.action);
  }
}

const invalidCases = [
  { name: "Sleep missing chip", data: { loggedAt: now, action: "Sleep" } },
  {
    name: "Activity missing duration",
    data: { loggedAt: now, action: "Activity", category: "Yoga" },
  },
  {
    name: "Food missing description",
    data: { loggedAt: now, action: "Food", category: "Lunch" },
  },
  { name: "Future datetime", data: { loggedAt: future, action: "Sleep", category: "Wakeup" } },
  { name: "Empty loggedAt", data: { loggedAt: "", action: "Sleep", category: "Wakeup" } },
];

for (const c of invalidCases) {
  const r = logFormSchema.safeParse(c.data);
  assert(`${c.name} rejected`, !r.success);
}

assert("Past datetime allowed", logFormSchema.safeParse({
  loggedAt: past,
  action: "Sleep",
  category: "Wakeup",
}).success);

// datetime-local wall clock must not be parsed as UTC on the server (IST = UTC+5:30)
const istOffset = -330;
const wallNow = nowForDatetimeLocal();
assert(
  "IST wall-clock now is not in the future (UTC server simulation)",
  !isLoggedAtInFuture(wallNow, istOffset)
);
const twoMinutesAgo = new Date(Date.now() - 2 * 60_000);
const wallPast = nowForDatetimeLocal(twoMinutesAgo);
assert(
  "IST wall-clock 2 min ago allowed under UTC offset",
  !isLoggedAtInFuture(wallPast, istOffset)
);
assert(
  "parseLoggedAtInstant uses client offset, not host TZ",
  parseLoggedAtInstant(wallPast, istOffset) < Date.now()
);

// --- display helpers ---
const sleepEntry = {
  rowIndex: 1,
  loggedAt: "2026-05-16T09:15",
  action: "Sleep",
  category: "Wakeup",
  details: { additionalComments: "Early" },
};
assert(
  "formatLogActionDisplay Sleep",
  formatLogActionDisplay(sleepEntry) === "Sleep · Wakeup"
);
assert(
  "formatLogEntrySummary Sleep comments only",
  formatLogEntrySummary(sleepEntry) === "Early"
);
assert("formatLogTime ISO", formatLogTime("2026-05-16T09:15") === "09:15");
assert("formatLogTime space", formatLogTime("2026-05-16 09:15") === "09:15");
assert("formatLogTime date-only", formatLogTime("2026-05-16") === "");

const legacy = {
  rowIndex: 2,
  loggedAt: "2026-05-16",
  action: "BedTime",
  category: "",
  details: {},
};
assert(
  "legacy BedTime display",
  formatLogActionDisplay(legacy) === "Sleep · Bed time"
);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
