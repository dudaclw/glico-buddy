import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, CalendarCheck2, ChevronRight, Clock3, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import {
  CozyCard,
  GlucoseStatusBadge,
  PixelMascot,
  ProgressQuestBar,
  StatCard,
} from "@/components/cozy";
import { FarmDashboardCard } from "@/components/farm";
import { HealthPrompt } from "@/components/HealthPrompt";
import { useFarm } from "@/hooks/useFarm";
import { useMeasurements } from "@/hooks/useMeasurements";
import { useProfile } from "@/hooks/useProfile";
import { useRewards } from "@/hooks/useRewards";
import { useStreak } from "@/hooks/useStreak";
import { periods } from "@/types/measurement";
import { getMeasurementSummary, getTodayKey } from "@/utils/measurementCalculations";

export const Route = createFileRoute("/app/")({
  component: Dashboard,
});

function getGreeting() {
  const hour = new Date().getHours();

  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function Dashboard() {
  const { measurements } = useMeasurements();
  const { profile } = useProfile();
  const { farm } = useFarm();
  const { rewards } = useRewards();
  const { streak, claimRewards } = useStreak(measurements);
  const [greeting, setGreeting] = useState("Olá");
  const [streakMessage, setStreakMessage] = useState("");

  function collectStreakRewards() {
    const result = claimRewards();
    if (result.total > 0) {
      setStreakMessage(`+${result.total} ATP de constância. Continue assim!`);
    }
  }

  const summary = getMeasurementSummary(measurements);
  const questGoal = 4;
  const remainingToday = Math.max(0, questGoal - summary.todayCount);
  const completedPeriods = new Set(
    measurements.filter((item) => item.date === getTodayKey()).map((item) => item.period),
  );
  const nextMissions = periods.filter((period) => !completedPeriods.has(period.id)).slice(0, 3);

  useEffect(() => {
    const updateGreeting = () => setGreeting(getGreeting());

    updateGreeting();
    const intervalId = window.setInterval(updateGreeting, 60_000);

    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-4 pt-2">
        <div>
          <p className="text-sm font-semibold text-primary">{greeting}</p>
          <h1 className="mt-0.5 text-[1.75rem] font-bold leading-tight">Fazenda glicêmica</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Cuide da glicemia e veja sua fazenda crescer.
          </p>
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-accent/25 px-3 py-1 text-sm font-semibold text-foreground before:h-2 before:w-2 before:rounded-full before:bg-accent">
            ATP: {rewards.careDrops}
          </p>
        </div>
        <PixelMascot className="shrink-0 animate-bounce-soft" />
      </header>

      <HealthPrompt />

      <CozyCard variant="wood" className="relative overflow-hidden p-5">
        <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-accent/90" />
        <p className="relative text-sm font-medium text-white/75">Última glicemia</p>
        {summary.latest ? (
          <>
            <div className="relative mt-2 flex items-end gap-2">
              <span className="tabular text-6xl font-bold leading-none tracking-tight">
                {summary.latest.glucoseValue}
              </span>
              <span className="mb-2 text-sm font-medium opacity-75">mg/dL</span>
            </div>
            <div className="relative mt-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium text-white/80">
                <Clock3 className="h-4 w-4" />
                {new Date(`${summary.latest.date}T12:00:00`).toLocaleDateString("pt-BR", {
                  day: "2-digit",
                  month: "short",
                })}
                {summary.latest.time ? `, ${summary.latest.time}` : ""}
              </div>
              <GlucoseStatusBadge value={summary.latest.glucoseValue} />
            </div>
          </>
        ) : (
          <div className="relative mt-4 rounded-2xl border border-white/25 bg-white/10 p-4">
            <p className="text-sm font-bold">Nenhuma medição registrada ainda.</p>
            <p className="mt-1 text-xs font-bold opacity-90">
              Cadastre sua primeira glicemia para visualizar o histórico.
            </p>
          </div>
        )}
      </CozyCard>

      <div className="grid grid-cols-2 gap-3">
        <StatCard
          icon={<TrendingUp className="h-5 w-5" />}
          label="Média geral"
          value={summary.averageAll === null ? "--" : `${summary.averageAll}`}
          helper={summary.averageAll === null ? "sem registros" : "mg/dL"}
        />
        <StatCard
          icon={<Activity className="h-5 w-5" />}
          label="Medições hoje"
          value={`${summary.todayCount}`}
          helper={remainingToday ? `${remainingToday} para completar` : "missão completa"}
        />
      </div>

      <ProgressQuestBar current={summary.todayCount} total={questGoal} />

      <CozyCard className="grid gap-3 p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent/25 text-xl leading-none">
            {streak.current > 0 ? "🔥" : "🌙"}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold">
              {streak.current > 0
                ? `${streak.current} dia${streak.current === 1 ? "" : "s"} seguidos`
                : "Sequência zerada"}
            </h2>
            <p className="text-xs font-bold text-muted-foreground">
              {streak.nextMilestone
                ? `Faltam ${streak.nextMilestone.days - streak.current} dia${
                    streak.nextMilestone.days - streak.current === 1 ? "" : "s"
                  } para +${streak.nextMilestone.reward} ATP`
                : "Todos os marcos conquistados!"}
              {streak.best > 0 ? ` · recorde: ${streak.best}` : ""}
            </p>
          </div>
        </div>

        {streakMessage && (
          <p className="rounded-2xl bg-accent px-3 py-2 text-sm font-bold text-foreground">
            {streakMessage}
          </p>
        )}

        {streak.pending.length > 0 && (
          <button
            type="button"
            onClick={collectStreakRewards}
            className="min-h-12 rounded-2xl border border-transparent bg-primary px-4 text-sm font-bold text-white shadow-tile active:scale-[0.98]"
          >
            Resgatar +{streak.pending.reduce((total, item) => total + item.reward, 0)} ATP
          </button>
        )}
      </CozyCard>

      <FarmDashboardCard farm={farm} />

      <Link
        to="/app/new"
        className="flex min-h-14 items-center justify-between rounded-2xl bg-primary px-5 text-primary-foreground shadow-cozy transition hover:brightness-105 active:scale-[0.98]"
      >
        <span className="text-base font-semibold">Registrar glicemia</span>
        <ChevronRight className="h-6 w-6" strokeWidth={2.2} />
      </Link>

      {profile.reminders && (
        <CozyCard className="mb-2">
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="h-5 w-5 text-primary" />
            <h2 className="text-base font-bold">Próximas missões</h2>
          </div>
          <div className="mt-3 grid gap-2">
            {nextMissions.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-2xl bg-card px-3 py-3 text-sm font-bold text-muted-foreground"
              >
                <span>{item.label}</span>
                <span className="rounded-full bg-success px-3 py-1 text-xs text-primary">
                  pendente
                </span>
              </div>
            ))}
          </div>
        </CozyCard>
      )}
    </div>
  );
}
