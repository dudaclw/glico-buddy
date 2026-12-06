// Primeira semana na home: checklist "Primeiros passos", gráfico de exemplo e pedido de conta.
// Plano: seção "Onboarding e ativação".
import { Link } from "@tanstack/react-router";
import { Check, CloudOff, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useProfile } from "@/hooks/useProfile";
import { authEnabled, useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import {
  firstSteps,
  shouldPromptAccount,
  showExampleChart,
  type FirstStep,
} from "@/services/activation";
import {
  getMilestones,
  MILESTONES_CHANGED_EVENT,
  updateMilestones,
  type Milestones,
} from "@/services/milestones";
import { isCaregiverView } from "@/services/profile";
import type { Measurement } from "@/types/measurement";

function useMilestones() {
  const [milestones, setMilestones] = useState<Milestones>({});
  useEffect(() => {
    const refresh = () => setMilestones(getMilestones());
    refresh();
    window.addEventListener(MILESTONES_CHANGED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(MILESTONES_CHANGED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return milestones;
}

/** Permissão de notificação do navegador: é o que faz um lembrete chegar de verdade. */
function useNotificationsGranted() {
  const [granted, setGranted] = useState(false);
  useEffect(() => {
    setGranted(typeof Notification !== "undefined" && Notification.permission === "granted");
  }, []);
  const request = async () => {
    if (typeof Notification === "undefined") return;
    setGranted((await Notification.requestPermission()) === "granted");
  };
  return { granted, request };
}

export function FirstRun({ measurements }: { measurements: Measurement[] }) {
  const { profile, setProfile } = useProfile();
  const { user } = useAuth();
  const milestones = useMilestones();
  const notifications = useNotificationsGranted();
  const caring = isCaregiverView(profile);
  // Sem Supabase (modo local) não existe conta para pedir.
  const hasAccount = !authEnabled || Boolean(user);
  const dates = measurements.map((item) => item.date);

  const steps = firstSteps(caring ? "child" : "self", {
    hasRecord: measurements.length > 0,
    reminders: notifications.granted,
    hasAccount,
    pdfDone: Boolean(milestones.firstPdfAt),
  });
  const allDone = steps.every((step) => step.done);
  const askAccount = shouldPromptAccount({
    hasAccount,
    recordCount: measurements.length,
    dismissedAt: milestones.accountPromptDismissedAt,
  });

  return (
    <>
      {askAccount && (
        <AccountPrompt
          count={measurements.length}
          onDismiss={() => updateMilestones({ accountPromptDismissedAt: measurements.length })}
        />
      )}
      {showExampleChart(dates) && <ExampleWeek />}
      {!allDone && (
        <FirstSteps
          steps={steps}
          onReminders={() => {
            void notifications.request();
            if (!profile.reminders) setProfile({ ...profile, reminders: true });
          }}
        />
      )}
      {!hasAccount && !askAccount && (
        <div className="flex items-center gap-3 rounded-2xl bg-secondary px-4 py-3 text-secondary-foreground">
          <CloudOff className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden />
          <p className="flex-1 text-sm font-medium">Seus registros estão só neste celular.</p>
          <Link to="/login" className="flex min-h-11 items-center text-sm font-extrabold underline">
            Criar conta
          </Link>
        </div>
      )}
    </>
  );
}

function AccountPrompt({ count, onDismiss }: { count: number; onDismiss: () => void }) {
  return (
    <section className="relative flex flex-col gap-3 rounded-[22px] border border-primary/40 bg-card p-[18px]">
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Agora não"
        className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full text-muted-foreground"
      >
        <X className="h-5 w-5" aria-hidden />
      </button>
      <h2 className="pr-10 text-[17px] font-bold">Você já tem {count} registros</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Hoje eles estão só neste celular. Crie uma conta para não perder o histórico se trocar ou
        perder o aparelho.
      </p>
      <Link
        to="/login"
        className="flex h-12 items-center justify-center rounded-2xl bg-primary text-[15px] font-bold text-primary-foreground active:scale-[0.98]"
      >
        Criar conta
      </Link>
    </section>
  );
}

function FirstSteps({ steps, onReminders }: { steps: FirstStep[]; onReminders: () => void }) {
  const done = steps.filter((step) => step.done).length;
  const action = (step: FirstStep) => {
    if (step.done) return null;
    const className = "min-h-11 shrink-0 px-1 text-sm font-extrabold text-primary";
    if (step.id === "record")
      return (
        <Link to="/app/new" className={cn(className, "flex items-center")}>
          Registrar
        </Link>
      );
    if (step.id === "reminders")
      return (
        <button type="button" onClick={onReminders} className={className}>
          Ativar
        </button>
      );
    if (step.id === "pdf")
      return (
        <Link to="/app/reports" className={cn(className, "flex items-center")}>
          Gerar
        </Link>
      );
    return (
      <Link to="/login" className={cn(className, "flex items-center")}>
        Criar
      </Link>
    );
  };
  return (
    <section className="flex flex-col gap-2.5 rounded-[22px] border border-border bg-card p-[18px]">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold">Primeiros passos</h2>
        <span className="tabular text-[13px] font-bold text-primary">{done} de 3</span>
      </div>
      <ol className="flex flex-col gap-1">
        {steps.map((step) => (
          <li key={step.id} className="flex min-h-11 items-center gap-3 text-[15px]">
            <span
              aria-hidden
              className={cn(
                "grid h-6 w-6 shrink-0 place-items-center rounded-full",
                step.done
                  ? "bg-primary text-primary-foreground"
                  : "border-2 border-[var(--app-input-border)]",
              )}
            >
              {step.done && <Check className="h-4 w-4" strokeWidth={3} />}
            </span>
            <span className={cn("flex-1", step.done && "text-muted-foreground line-through")}>
              {step.label}
              <span className="sr-only">{step.done ? " (feito)" : " (a fazer)"}</span>
            </span>
            {action(step)}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Gráfico sem dados reais, marcado como exemplo, para a home não nascer vazia. */
function ExampleWeek() {
  return (
    <section className="flex flex-col gap-2 rounded-[20px] border border-dashed border-[var(--app-input-border)] bg-card px-4 py-3.5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold">Sua semana vai ficar assim</h2>
        <span className="text-xs font-bold tracking-[0.06em] text-muted-foreground">EXEMPLO</span>
      </div>
      <svg
        viewBox="0 0 320 64"
        role="img"
        aria-label="Gráfico de exemplo, sem dados reais"
        className="h-16 w-full"
      >
        <rect x="0" y="18" width="320" height="28" rx="6" className="fill-secondary" />
        <polyline
          points="8,30 56,22 104,40 152,28 200,50 248,26 312,34"
          fill="none"
          className="stroke-muted-foreground"
          strokeWidth="2.5"
          strokeDasharray="5 5"
          strokeLinecap="round"
        />
      </svg>
      <p className="text-[13px] text-muted-foreground">
        Com 3 dias de registros, a faixa da meta e os seus horários aparecem aqui.
      </p>
    </section>
  );
}
