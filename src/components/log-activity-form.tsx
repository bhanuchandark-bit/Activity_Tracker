"use client";

import { submitLogEntry } from "@/app/actions/activity-actions";
import { ChipSelect } from "@/components/chip-select";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ACTIVITY_CHIPS,
  emptyLogFormDefaults,
  FOOD_CHIPS,
  formStateForActionChange,
  HEALTH_CHIPS,
  LOG_ACTIONS,
  SLEEP_CHIPS,
  logFormSchema,
  nowForDatetimeLocal,
  POTI_COMPLETION,
  POTI_CONSISTENCY,
  YES_NO,
  type LogAction,
  type LogFormValues,
} from "@/config/log-schema";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

type FormState = ReturnType<typeof emptyLogFormDefaults>;

type FieldErrors = Partial<Record<keyof FormState | "form", string>>;

function additionalCommentsField(state: FormState) {
  const t = state.additionalComments.trim();
  return t ? { additionalComments: t } : {};
}

function buildPayload(state: FormState): LogFormValues | null {
  if (!state.action) return null;

  const base = { loggedAt: state.loggedAt, action: state.action as LogAction };
  const comments = additionalCommentsField(state);

  switch (state.action) {
    case "Sleep":
      return {
        ...base,
        action: "Sleep",
        category: state.category as (typeof SLEEP_CHIPS)[number],
        ...comments,
      };
    case "Activity":
      return {
        ...base,
        action: "Activity",
        category: state.category,
        durationMinutes: state.durationMinutes,
        ...comments,
      };
    case "Food":
      return {
        ...base,
        action: "Food",
        category: state.category,
        foodDescription: state.foodDescription,
        ...comments,
      };
    case "Poti":
      return {
        ...base,
        action: "Poti",
        consistency: state.consistency as (typeof POTI_CONSISTENCY)[number],
        completion: state.completion as (typeof POTI_COMPLETION)[number],
        painComplaint: state.painComplaint as (typeof YES_NO)[number],
        painNotes: state.painNotes,
        potiDurationMinutes: state.potiDurationMinutes,
        ...comments,
      };
    case "Health issue":
      return {
        ...base,
        action: "Health issue",
        category: state.category as (typeof HEALTH_CHIPS)[number],
        severity: state.severity,
        durationMinutes: state.durationMinutes,
        medication: state.medication,
        ...comments,
      };
    case "Medicine":
      return {
        ...base,
        action: "Medicine",
        medicineFor: state.medicineFor,
        medicineType: state.medicineType,
        ...comments,
      };
    default:
      return null;
  }
}

function mapZodErrors(
  issues: { path: PropertyKey[]; message: string }[]
): FieldErrors {
  const out: FieldErrors = {};
  for (const i of issues) {
    const path = i.path.filter((p): p is string => typeof p === "string");
    const key = path[path.length - 1] ?? path[0];
    if (typeof key === "string" && key in emptyLogFormDefaults()) {
      out[key as keyof FormState] = i.message;
    }
  }
  return out;
}

type LogActivityFormProps = {
  disabled?: boolean;
  onSaved?: (date: string) => void;
};

export function LogActivityForm({ disabled, onSaved }: LogActivityFormProps) {
  const [form, setForm] = useState<FormState>(emptyLogFormDefaults);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  /** Avoid SSR (UTC) leaking into datetime-local `max` / default value. */
  const [maxLoggedAt, setMaxLoggedAt] = useState<string | undefined>();
  const syncedClientTime = useRef(false);

  useEffect(() => {
    const now = nowForDatetimeLocal();
    setMaxLoggedAt(now);
    if (!syncedClientTime.current) {
      syncedClientTime.current = true;
      setForm((prev) => ({ ...prev, loggedAt: now }));
    }
  }, []);

  const set = useCallback(<K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const onActionChange = (action: LogAction | null) => {
    setForm((prev) => formStateForActionChange(prev, action ?? ""));
    setErrors({});
  };

  const busy = disabled || saving;
  const action = form.action as LogAction | "";

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.action) {
      setErrors({ action: "Select an action" });
      return;
    }

    const payload = buildPayload(form);
    if (!payload) return;

    const parsed = logFormSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(mapZodErrors(parsed.error.issues));
      toast.error(parsed.error.issues[0]?.message ?? "Check the form");
      return;
    }

    setSaving(true);
    try {
      const res = await submitLogEntry(
        parsed.data,
        new Date().getTimezoneOffset()
      );
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Saved");
      const date = form.loggedAt.slice(0, 10);
      setForm(emptyLogFormDefaults());
      onSaved?.(date);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border-2 shadow-sm">
      <CardHeader className="pb-4">
        <CardTitle className="text-xl font-semibold tracking-tight">
          Log activity
        </CardTitle>
        <CardDescription>
          Update your entries for the selected day, then save.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-6">
          <Field label="Date & Time">
            <Input
              type="datetime-local"
              value={form.loggedAt}
              onChange={(e) => set("loggedAt", e.target.value)}
              disabled={busy}
              className="min-h-12 text-base"
              max={maxLoggedAt}
            />
            <p className="text-muted-foreground text-xs">
              Defaults to now. You can pick an earlier date and time.
            </p>
          </Field>

          <Field label="Action" error={errors.action}>
            <Select
              value={action || null}
              onValueChange={(v) => onActionChange(v as LogAction)}
              disabled={busy}
            >
              <SelectTrigger
                className={cn(
                  "h-auto min-h-12 w-full max-w-none py-2.5 text-base",
                  errors.action && "border-destructive"
                )}
              >
                <SelectValue placeholder="Select action…" />
              </SelectTrigger>
              <SelectContent>
                {LOG_ACTIONS.map((a) => (
                  <SelectItem key={a} value={a}>
                    {a}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          {action === "Sleep" ? (
            <DynamicSection>
              <ChipSelect
                label="Sleep"
                options={SLEEP_CHIPS}
                value={form.category}
                onChange={(v) => set("category", v)}
                disabled={busy}
                error={errors.category}
              />
            </DynamicSection>
          ) : null}

          {action === "Activity" ? (
            <DynamicSection>
              <ChipSelect
                label="Activity"
                options={ACTIVITY_CHIPS}
                value={form.category}
                onChange={(v) => set("category", v)}
                disabled={busy}
                error={errors.category}
              />
              <Field label="How long? (minutes)" error={errors.durationMinutes}>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  placeholder="e.g. 30"
                  value={form.durationMinutes}
                  onChange={(e) => set("durationMinutes", e.target.value)}
                  disabled={busy}
                  className="min-h-12 text-base"
                />
              </Field>
            </DynamicSection>
          ) : null}

          {action === "Food" ? (
            <DynamicSection>
              <ChipSelect
                label="Food"
                options={FOOD_CHIPS}
                value={form.category}
                onChange={(v) => set("category", v)}
                disabled={busy}
                error={errors.category}
              />
              <Field label="What did they have?" error={errors.foodDescription}>
                <Input
                  type="text"
                  placeholder={
                    form.category === "Others"
                      ? "Describe the food…"
                      : "e.g. Dosa, rice, fruits…"
                  }
                  value={form.foodDescription}
                  onChange={(e) => set("foodDescription", e.target.value)}
                  disabled={busy}
                  className="min-h-12 text-base"
                />
              </Field>
            </DynamicSection>
          ) : null}

          {action === "Poti" ? (
            <DynamicSection>
              <ChipSelect
                label="Consistency"
                options={POTI_CONSISTENCY}
                value={form.consistency}
                onChange={(v) =>
                  set("consistency", v as FormState["consistency"])
                }
                disabled={busy}
                error={errors.consistency}
              />
              <ChipSelect
                label="Fully or partially?"
                options={POTI_COMPLETION}
                value={form.completion}
                onChange={(v) =>
                  set("completion", v as FormState["completion"])
                }
                disabled={busy}
                error={errors.completion}
              />
              <ChipSelect
                label="Any pain complaint?"
                options={YES_NO}
                value={form.painComplaint}
                onChange={(v) => {
                  set("painComplaint", v as FormState["painComplaint"]);
                  if (v === "No") set("painNotes", "");
                }}
                disabled={busy}
                error={errors.painComplaint}
              />
              {form.painComplaint === "Yes" ? (
                <Field label="Pain details (optional)" error={errors.painNotes}>
                  <Input
                    type="text"
                    placeholder="Describe the pain…"
                    value={form.painNotes}
                    onChange={(e) => set("painNotes", e.target.value)}
                    disabled={busy}
                    className="min-h-12 text-base"
                  />
                </Field>
              ) : null}
              <Field
                label="How long did they sit? (minutes)"
                error={errors.potiDurationMinutes}
              >
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="e.g. 10"
                  value={form.potiDurationMinutes}
                  onChange={(e) => set("potiDurationMinutes", e.target.value)}
                  disabled={busy}
                  className="min-h-12 text-base"
                />
              </Field>
            </DynamicSection>
          ) : null}

          {action === "Health issue" ? (
            <DynamicSection>
              <ChipSelect
                label="Health issue"
                options={HEALTH_CHIPS}
                value={form.category}
                onChange={(v) => set("category", v)}
                disabled={busy}
                error={errors.category}
              />
              <Field label="Severity (1–5)" error={errors.severity}>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Button
                      key={n}
                      type="button"
                      variant={form.severity === String(n) ? "default" : "outline"}
                      size="lg"
                      disabled={busy}
                      className="min-h-12 min-w-12 rounded-full text-base font-semibold"
                      onClick={() => set("severity", String(n))}
                    >
                      {n}
                    </Button>
                  ))}
                </div>
              </Field>
              <Field label="How long? (minutes)" error={errors.durationMinutes}>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={form.durationMinutes}
                  onChange={(e) => set("durationMinutes", e.target.value)}
                  disabled={busy}
                  className="min-h-12 text-base"
                />
              </Field>
              <Field label="Medication" error={errors.medication}>
                <Input
                  type="text"
                  placeholder="What was given?"
                  value={form.medication}
                  onChange={(e) => set("medication", e.target.value)}
                  disabled={busy}
                  className="min-h-12 text-base"
                />
              </Field>
            </DynamicSection>
          ) : null}

          {action === "Medicine" ? (
            <DynamicSection>
              <Field label="Medicine for what?" error={errors.medicineFor}>
                <Input
                  type="text"
                  placeholder="e.g. fever, allergy…"
                  value={form.medicineFor}
                  onChange={(e) => set("medicineFor", e.target.value)}
                  disabled={busy}
                  className="min-h-12 text-base"
                />
              </Field>
              <Field label="Type" error={errors.medicineType}>
                <Input
                  type="text"
                  placeholder="e.g. syrup, tablet…"
                  value={form.medicineType}
                  onChange={(e) => set("medicineType", e.target.value)}
                  disabled={busy}
                  className="min-h-12 text-base"
                />
              </Field>
            </DynamicSection>
          ) : null}

          {action ? (
            <Field label="Additional comments">
              <Input
                type="text"
                placeholder="Optional notes…"
                value={form.additionalComments}
                onChange={(e) => set("additionalComments", e.target.value)}
                disabled={busy}
                className="min-h-12 text-base"
              />
            </Field>
          ) : null}

          <Button
            type="submit"
            size="lg"
            disabled={busy || !action}
            className="min-h-12 w-full rounded-xl text-base font-semibold"
          >
            {saving ? "Saving…" : "Save"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function DynamicSection({ children }: { children: ReactNode }) {
  return (
    <div className="animate-in fade-in slide-in-from-top-2 flex flex-col gap-5 duration-200">
      {children}
    </div>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label className="text-sm font-medium">{label}</Label>
      {children}
      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
