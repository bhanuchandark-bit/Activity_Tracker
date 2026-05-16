"use client";

import { loadLogsForDate } from "@/app/actions/activity-actions";
import { LogActivityForm } from "@/components/log-activity-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatLogActionDisplay,
  formatLogEntrySummary,
  formatLogTime,
  type LogEntry,
} from "@/config/log-schema";
import { LogOutIcon } from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

type ActivityTrackerProps = {
  userEmail: string;
  defaultDate: string;
  initialEntries: LogEntry[];
  sheetError: string | null;
};

export function ActivityTracker({
  userEmail,
  defaultDate,
  initialEntries,
  sheetError,
}: ActivityTrackerProps) {
  const { status } = useSession();
  const [feedDate, setFeedDate] = useState(defaultDate);
  const [entries, setEntries] = useState<LogEntry[]>(initialEntries);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const skipInitialFeedFetch = useRef(true);

  const refreshFeed = useCallback(
    (date: string) => {
      setLoadError(null);
      startTransition(async () => {
        const res = await loadLogsForDate(date);
        if (!res.ok) {
          setLoadError(res.error);
          toast.error(res.error);
          setEntries([]);
          return;
        }
        setEntries(res.entries);
      });
    },
    []
  );

  useEffect(() => {
    if (sheetError) toast.error(sheetError);
  }, [sheetError]);

  useEffect(() => {
    if (skipInitialFeedFetch.current) {
      skipInitialFeedFetch.current = false;
      return;
    }
    refreshFeed(feedDate);
  }, [feedDate, refreshFeed]);

  const sessionLoading = status === "loading";
  const feedBusy = isPending;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 p-4 pb-12">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
            Signed in
          </p>
          <p className="truncate text-sm font-medium">{userEmail}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="default"
          className="min-h-11 shrink-0 gap-2"
          onClick={() => signOut({ callbackUrl: "/" })}
          disabled={sessionLoading}
        >
          <LogOutIcon className="size-4" aria-hidden />
          Sign out
        </Button>
      </header>

      <LogActivityForm
        disabled={sessionLoading}
        onSaved={(date) => {
          setFeedDate(date);
          refreshFeed(date);
        }}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Today&apos;s log</CardTitle>
          <CardDescription>
            Entries for the day you saved (filter by date).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="feed-date"
              className="text-sm font-medium leading-none"
            >
              View logs for
            </label>
            <input
              id="feed-date"
              type="date"
              value={feedDate}
              onChange={(e) => setFeedDate(e.target.value)}
              disabled={feedBusy}
              className="border-input bg-background ring-offset-background focus-visible:ring-ring flex min-h-11 w-full rounded-lg border px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50"
            />
          </div>

          {loadError ? (
            <p className="text-destructive text-sm" role="alert">
              {loadError}
            </p>
          ) : null}

          {feedBusy ? (
            <p className="text-muted-foreground text-sm">Loading…</p>
          ) : entries.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No entries for {feedDate} yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {[...entries].reverse().map((entry) => (
                <li
                  key={`${entry.rowIndex}-${entry.loggedAt}`}
                  className="flex flex-col gap-1 rounded-xl border bg-muted/40 px-3 py-3"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-base font-semibold">
                      {formatLogActionDisplay(entry)}
                    </span>
                    <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                      {formatLogTime(entry.loggedAt)}
                    </span>
                  </div>
                  <span className="text-muted-foreground text-sm">
                    {formatLogEntrySummary(entry)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
