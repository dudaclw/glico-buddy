import type { ReactNode } from "react";
import {
  Bed,
  Coffee,
  Edit3,
  HelpCircle,
  Moon,
  Plus,
  Trash2,
  Soup,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Utensils,
} from "lucide-react";
import { NiveloMark } from "@/components/NiveloMark";
import { useProfile } from "@/hooks/useProfile";
import { recordedByLine } from "@/services/careMessages";
import { isCaregiverView } from "@/services/profile";
import { cn } from "@/lib/utils";
import { getPeriodLabel, periods, type Measurement, type PeriodId } from "@/types/measurement";

type GlucoseStatus = "low" | "ideal" | "high";

const periodIcons: Record<PeriodId, typeof Sun> = {
  jejum: Sunrise,
  cafe_manha: Coffee,
  antes_cafe: Coffee,
  depois_cafe: Coffee,
  antes_almoco: Utensils,
  depois_almoco: Soup,
  cafe_tarde: Coffee,
  antes_jantar: Sunset,
  depois_jantar: Utensils,
  antes_dormir: Bed,
  madrugada: Moon,
  outro: HelpCircle,
};

const statusClasses: Record<GlucoseStatus, string> = {
  low: "bg-destructive/10 text-destructive",
  ideal: "bg-success text-success-foreground",
  high: "bg-warning text-warning-foreground",
};

function getGlucoseStatus(value: number, min: number, max: number): GlucoseStatus {
  if (value < min) return "low";
  if (value > max) return "high";
  return "ideal";
}

function getStatusLabel(status: GlucoseStatus) {
  if (status === "low") return "Baixa";
  if (status === "high") return "Alta";
  return "Ideal";
}

export function CozyCard({
  children,
  className,
  variant = "cream",
}: {
  children: ReactNode;
  className?: string;
  variant?: "cream" | "wood" | "sky" | "grass";
}) {
  return (
    <section
      className={cn(
        "rounded-[22px] border p-[18px]",
        variant === "cream" && "border-border bg-card text-card-foreground",
        variant === "wood" && "border-transparent bg-hero text-hero-foreground",
        variant === "sky" && "border-transparent bg-secondary",
        variant === "grass" && "border-transparent bg-success",
        className,
      )}
    >
      {children}
    </section>
  );
}

// Antes era o gatinho pixelado; agora mostra a marca NIVELO em todas as telas que o usam.
export function PixelMascot({ className }: { className?: string }) {
  return <NiveloMark className={cn("h-12", className)} />;
}

export function GlucoseStatusBadge({ value }: { value: number }) {
  const { profile } = useProfile();
  const status = getGlucoseStatus(value, profile.targetMin, profile.targetMax);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold before:h-1.5 before:w-1.5 before:rounded-full before:bg-current",
        statusClasses[status],
      )}
    >
      {getStatusLabel(status)}
    </span>
  );
}

export function StatCard({
  icon,
  label,
  value,
  helper,
  className,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  helper?: string;
  className?: string;
}) {
  return (
    <CozyCard className={cn("p-3", className)}>
      <div className="flex items-center gap-2 text-muted-foreground">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-success text-primary">
          {icon}
        </span>
        <span className="text-xs font-semibold">{label}</span>
      </div>
      <div className="tabular mt-3 text-3xl font-bold leading-none tracking-tight">{value}</div>
      {helper && <p className="mt-1 text-xs font-medium text-muted-foreground">{helper}</p>}
    </CozyCard>
  );
}

export function ProgressQuestBar({ current, total }: { current: number; total: number }) {
  const progress = Math.min(100, Math.round((current / total) * 100));

  return (
    <CozyCard className="overflow-hidden">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-primary">Missão do dia</p>
          <h2 className="mt-0.5 text-lg font-bold">Registrar {total} medições</h2>
        </div>
        <div className="grid h-11 w-11 place-items-center rounded-full bg-accent/25">
          <Star className="h-5 w-5 fill-accent text-accent" />
        </div>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>
      <p className="mt-2 text-xs font-medium text-muted-foreground">
        {current} de {total} registros completos
      </p>
    </CozyCard>
  );
}

export function PeriodSelector({
  value,
  onChange,
}: {
  value: PeriodId | "";
  onChange: (period: PeriodId) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {periods.map((period) => {
        const Icon = periodIcons[period.id];
        const active = value === period.id;
        return (
          <button
            key={period.id}
            type="button"
            onClick={() => onChange(period.id)}
            className={cn(
              "min-h-24 rounded-2xl border p-2 text-center transition active:scale-[0.98]",
              active
                ? "border-primary bg-secondary text-primary ring-1 ring-primary"
                : "border-border bg-card text-muted-foreground hover:border-primary/40",
            )}
          >
            <Icon className="mx-auto h-6 w-6" strokeWidth={2} />
            <span className="mt-2 block text-xs font-semibold leading-tight">
              {period.shortLabel}
            </span>
            <span className="mt-1 block text-[11px] font-medium opacity-70">{period.timeHint}</span>
          </button>
        );
      })}
    </div>
  );
}

export function InsulinStepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center rounded-2xl border border-border bg-card p-1.5">
      <button
        type="button"
        onClick={() => onChange(Math.max(0, value - 1))}
        className="grid h-12 w-12 place-items-center rounded-xl bg-muted text-xl font-bold text-foreground active:scale-95"
      >
        -
      </button>
      <div className="flex-1 text-center">
        <div className="text-3xl font-bold tabular-nums">{value}</div>
        <div className="text-xs font-medium text-muted-foreground">unidades</div>
      </div>
      <button
        type="button"
        onClick={() => onChange(Math.min(50, value + 1))}
        className="grid h-12 w-12 place-items-center rounded-xl bg-primary text-xl font-bold text-primary-foreground active:scale-95"
      >
        <Plus className="h-5 w-5" strokeWidth={2.2} />
      </button>
    </div>
  );
}

export function MeasurementCard({
  measurement,
  onEdit,
  onDelete,
}: {
  measurement: Measurement;
  onEdit?: (measurement: Measurement) => void;
  onDelete?: (measurement: Measurement) => void;
}) {
  const { profile } = useProfile();
  // No perfil cuidador, mostra quem registrou (Bloco A).
  const recorded = isCaregiverView(profile) ? recordedByLine(measurement.recordedBy) : "";
  return (
    <CozyCard className="p-3">
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-secondary">
          {(() => {
            const Icon = periodIcons[measurement.period];
            return <Icon className="h-5 w-5 text-secondary-foreground" />;
          })()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{getPeriodLabel(measurement.period)}</p>
          <p className="text-xs font-medium text-muted-foreground">
            {measurement.time || "Sem horário"}
            {measurement.insulinUnits ? ` · ${measurement.insulinUnits}U` : ""}
            {recorded ? ` · ${recorded}` : ""}
          </p>
          {measurement.notes && (
            <p className="mt-1 truncate text-xs text-muted-foreground">{measurement.notes}</p>
          )}
        </div>
        <div className="text-right">
          <div className="tabular text-2xl font-bold leading-none tracking-tight">
            {measurement.glucoseValue}
          </div>
          <div className="mt-1">
            <GlucoseStatusBadge value={measurement.glucoseValue} />
          </div>
        </div>
        {(onEdit || onDelete) && (
          <div className="grid gap-2">
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(measurement)}
                aria-label="Editar medição"
                className="grid h-9 w-9 place-items-center rounded-xl text-muted-foreground hover:bg-muted active:scale-95"
              >
                <Edit3 className="h-4 w-4" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(measurement)}
                aria-label="Excluir medição"
                className="grid h-9 w-9 place-items-center rounded-xl text-destructive hover:bg-destructive/10 active:scale-95"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </CozyCard>
  );
}
