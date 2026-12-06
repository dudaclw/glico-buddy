import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Peças pequenas de formulário usadas na entrada e na ficha de saúde.

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

const chip = "rounded-2xl border-2 px-3 py-2 text-sm font-bold transition active:scale-[0.98]";
const chipOn = "border-primary bg-primary text-white";
const chipOff = "border-border bg-card text-foreground";

export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<T, string>;
  value: T | undefined;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-xs font-bold text-muted-foreground">{label}</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup">
        {(Object.keys(options) as T[]).map((key) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={value === key}
            onClick={() => onChange(key)}
            className={cn(chip, value === key ? chipOn : chipOff)}
          >
            {options[key]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function MultiChoice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<T, string>;
  value: T[] | undefined;
  onChange: (value: T[]) => void;
}) {
  const selected = value ?? [];
  return (
    <fieldset>
      <legend className="mb-1 text-xs font-bold text-muted-foreground">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(options) as T[]).map((key) => {
          const on = selected.includes(key);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? selected.filter((k) => k !== key) : [...selected, key])}
              className={cn(chip, on ? chipOn : chipOff)}
            >
              {options[key]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function PrimaryButton({
  children,
  disabled,
  onClick,
}: {
  children: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="min-h-14 w-full rounded-[1.35rem] bg-primary px-5 text-lg font-bold text-white shadow-cozy transition active:scale-[0.98] disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export function GhostButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-12 w-full rounded-[1.35rem] px-5 text-base font-bold text-muted-foreground active:scale-[0.98]"
    >
      {children}
    </button>
  );
}

export function StepBar({ current, total }: { current: number; total: number }) {
  return (
    <div
      className="h-2.5 overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current}
    >
      <div
        className="h-full rounded-full bg-primary transition-all duration-500"
        style={{ width: `${Math.round((current / total) * 100)}%` }}
      />
    </div>
  );
}
