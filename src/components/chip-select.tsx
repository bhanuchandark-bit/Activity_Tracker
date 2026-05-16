"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type ChipSelectProps = {
  label: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string;
};

export function ChipSelect({
  label,
  options,
  value,
  onChange,
  disabled,
  error,
}: ChipSelectProps) {
  return (
    <div className="flex flex-col gap-2">
      <Label className="text-sm font-medium">{label}</Label>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((opt) => {
          const active = value === opt;
          return (
            <Button
              key={opt}
              type="button"
              variant={active ? "default" : "outline"}
              size="lg"
              disabled={disabled}
              className={cn(
                "min-h-11 rounded-full px-4 text-sm font-medium",
                active && "shadow-sm"
              )}
              onClick={() => onChange(opt)}
            >
              {opt}
            </Button>
          );
        })}
      </div>
      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
