import { auth } from "@/auth";
import { ActivityTracker } from "@/components/activity-tracker";
import {
  formatGoogleSheetsError,
  getLogsForDate,
} from "@/lib/google-sheets";

export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await auth();
  const today = new Date().toISOString().slice(0, 10);
  let initialEntries: Awaited<ReturnType<typeof getLogsForDate>> = [];
  let sheetError: string | null = null;
  try {
    initialEntries = await getLogsForDate(today);
  } catch (e) {
    sheetError = formatGoogleSheetsError(e);
  }

  return (
    <ActivityTracker
      userEmail={session?.user?.email ?? ""}
      defaultDate={today}
      initialEntries={initialEntries}
      sheetError={sheetError}
    />
  );
}
