import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { authEnabled, useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type { Measurement } from "@/types/measurement";

/** Dias com registro para a primeira semana "acabar" (o gráfico real e a ficha aparecem). */
export const FIRST_WEEK_DAYS = 3;

export function daysWithRecords(measurements: Measurement[]) {
  return new Set(measurements.map((item) => item.date)).size;
}

// Enquanto não há dados para o gráfico real: um exemplo marcado, para mostrar o que vem.
export function ExampleWeekCard() {
  return (
    <section
      aria-label="Exemplo de como o gráfico da semana vai ficar"
      className="flex flex-col gap-3 rounded-[22px] border border-dashed border-muted-foreground/40 bg-card p-[18px]"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-bold">Sua semana vai ficar assim</h2>
        <span className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
          Exemplo
        </span>
      </div>
      <svg viewBox="0 0 300 64" className="w-full" aria-hidden>
        <rect x="0" y="14" width="300" height="34" rx="6" className="fill-secondary" />
        <polyline
          points="4,30 40,24 80,36 120,30 160,28 200,44 240,30 280,26 296,30"
          fill="none"
          strokeWidth="2.5"
          strokeDasharray="6 5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-muted-foreground/70"
        />
      </svg>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Com {FIRST_WEEK_DAYS} dias de registros, a faixa da meta e os seus horários aparecem aqui.
      </p>
    </section>
  );
}

type Step = { label: string; done: boolean; action?: ReactNode };

// Checklist da primeira semana; some quando tudo estiver feito.
export function FirstSteps({
  measurements,
  plantedSeed,
}: {
  measurements: Measurement[];
  plantedSeed: boolean;
}) {
  const { user } = useAuth();
  const days = daysWithRecords(measurements);
  const steps: Step[] = [
    { label: "Fazer o primeiro registro", done: measurements.length > 0 },
    {
      label: `Registrar em ${FIRST_WEEK_DAYS} dias diferentes (${Math.min(days, FIRST_WEEK_DAYS)} de ${FIRST_WEEK_DAYS})`,
      done: days >= FIRST_WEEK_DAYS,
    },
    authEnabled
      ? {
          label: "Criar conta para não perder os registros",
          done: Boolean(user),
          action: (
            <Link
              to="/login"
              search={{ modo: "criar" }}
              className="flex min-h-11 shrink-0 items-center text-sm font-bold text-primary"
            >
              Criar
            </Link>
          ),
        }
      : {
          label: "Plantar a primeira semente na fazenda",
          done: plantedSeed,
          action: (
            <Link
              to="/app/farm"
              className="flex min-h-11 shrink-0 items-center text-sm font-bold text-primary"
            >
              Plantar
            </Link>
          ),
        },
  ];
  const doneCount = steps.filter((step) => step.done).length;
  if (doneCount === steps.length) return null;

  return (
    <section className="flex flex-col gap-2 rounded-[22px] border border-border bg-card p-[18px]">
      <div className="flex items-center justify-between">
        <h2 className="text-[17px] font-bold">Primeiros passos</h2>
        <span className="text-sm font-bold text-primary">
          {doneCount} de {steps.length}
        </span>
      </div>
      <ul className="flex flex-col">
        {steps.map((step) => (
          <li key={step.label} className="flex min-h-12 items-center gap-3 py-1">
            <span
              className={cn(
                "grid h-7 w-7 shrink-0 place-items-center rounded-full",
                step.done
                  ? "bg-primary text-primary-foreground"
                  : "border-2 border-muted-foreground/40",
              )}
              aria-hidden
            >
              {step.done && <Check className="h-4 w-4" strokeWidth={3} />}
            </span>
            <span
              className={cn(
                "flex-1 text-[15px]",
                step.done && "text-muted-foreground line-through decoration-muted-foreground/50",
              )}
            >
              {step.label}
              <span className="sr-only">{step.done ? " (feito)" : " (a fazer)"}</span>
            </span>
            {!step.done && step.action}
          </li>
        ))}
      </ul>
    </section>
  );
}
