import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Clock3, Plus, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CozyCard } from "@/components/cozy";
import { HealthPrompt } from "@/components/HealthPrompt";
import { NiveloMark } from "@/components/NiveloMark";
import { useFarm } from "@/hooks/useFarm";
import { useMeasurements } from "@/hooks/useMeasurements";
import { useProfile } from "@/hooks/useProfile";
import { useRewards } from "@/hooks/useRewards";
import { useStreak } from "@/hooks/useStreak";
import { cn } from "@/lib/utils";
import { getFarmPlantIcon, getPlantHealth, type Farm, type FarmPlant } from "@/types/farm";
import { getPeriodLabel, periods, type Measurement, type PeriodId } from "@/types/measurement";
import { formatDateKey, getTodayKey } from "@/utils/measurementCalculations";

export const Route = createFileRoute("/app/")({
  component: Dashboard,
});

const DAILY_GOAL = 4;
const WEEK_GOAL = 5;
const WEEKDAY_LABELS = ["S", "T", "Q", "Q", "S", "S", "D"];
// Hora aproximada de cada período, só para sugerir o próximo registro.
const PERIOD_HOURS: Partial<Record<PeriodId, number>> = {
  jejum: 7,
  cafe_manha: 8,
  antes_almoco: 12,
  depois_almoco: 14,
  cafe_tarde: 16,
  antes_jantar: 19,
  depois_jantar: 21,
  antes_dormir: 22,
};

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function daysAgoKey(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return formatDateKey(date);
}

function measuredAt(item: Measurement) {
  return new Date(`${item.date}T${item.time || "12:00"}:00`);
}

function relativeTime(item: Measurement) {
  const minutes = Math.round((Date.now() - measuredAt(item).getTime()) / 60_000);
  const time = item.time ? `, ${item.time}` : "";
  if (item.date === getTodayKey()) {
    if (!item.time) return "Hoje";
    if (minutes < 1) return "Agora";
    if (minutes < 60) return `Há ${minutes} min`;
    return `Há ${Math.floor(minutes / 60)} h`;
  }
  if (item.date === daysAgoKey(1)) return `Ontem${time}`;
  const date = new Date(`${item.date}T12:00:00`).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
  });
  return `${date}${time}`;
}

function Dashboard() {
  const { measurements } = useMeasurements();
  const { profile } = useProfile();
  const { farm } = useFarm();
  const { rewards } = useRewards();
  const { streak, claimRewards } = useStreak(measurements);
  const [greeting, setGreeting] = useState<string | null>(null);
  const [streakMessage, setStreakMessage] = useState("");

  useEffect(() => {
    const update = () => setGreeting(getGreeting());
    update();
    const id = window.setInterval(update, 60_000);
    return () => window.clearInterval(id);
  }, []);

  function collectStreakRewards() {
    const result = claimRewards();
    if (result.total > 0) setStreakMessage(`+${result.total} ATP de constância. Continue assim!`);
  }

  // Tudo aqui depende do relógio e do fuso do aparelho (e os dados vêm do localStorage),
  // então só renderiza no cliente: no SSR o "hoje" do servidor pode ser outro dia.
  if (!greeting) return <div className="min-h-[60vh]" />;

  const rawFirst = profile.name.trim().split(" ")[0] ?? "";
  const firstName = rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1);

  return (
    <div className="space-y-4 pb-2">
      <header className="flex items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-3">
          <NiveloMark className="h-9 shrink-0" />
          <div className="leading-tight">
            <p className="text-sm text-muted-foreground">
              {firstName ? `${greeting},` : `${greeting}!`}
            </p>
            <p className="font-display text-xl font-bold">
              {firstName || "Vamos acompanhar seus níveis?"}
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2 text-sm font-semibold shadow-tile">
          <Zap className="h-4 w-4 fill-amber-400 text-amber-500" />
          <span className="tabular">{rewards.careDrops}</span> ATP
        </span>
      </header>

      <HealthPrompt />

      <LatestReading
        latest={measurements[0] ?? null}
        previous={measurements[1] ?? null}
        min={profile.targetMin}
        max={profile.targetMax}
      />

      <Link
        to="/app/new"
        className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-base font-semibold text-primary-foreground shadow-cozy transition hover:brightness-105 active:scale-[0.98]"
      >
        <Plus className="h-5 w-5" strokeWidth={2.4} />
        Registrar glicemia
      </Link>

      <TodayCard measurements={measurements} showNext={profile.reminders} />

      <SevenDayStats measurements={measurements} min={profile.targetMin} max={profile.targetMax} />

      <WeekCard measurements={measurements}>
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3 text-sm">
          <span className="text-muted-foreground">
            {streak.current > 0
              ? `🔥 ${streak.current === 1 ? "1 dia seguido" : `${streak.current} dias seguidos`}`
              : "Sequência zerada"}
          </span>
          <span className="text-right text-xs text-muted-foreground">
            {streak.nextMilestone
              ? `+${streak.nextMilestone.reward} ATP em ${streak.nextMilestone.days - streak.current} dia${
                  streak.nextMilestone.days - streak.current === 1 ? "" : "s"
                }`
              : "Todos os marcos conquistados"}
          </span>
        </div>
        {streakMessage && (
          <p className="mt-3 rounded-xl bg-secondary px-3 py-2 text-sm font-semibold text-secondary-foreground">
            {streakMessage}
          </p>
        )}
        {streak.pending.length > 0 && (
          <button
            type="button"
            onClick={collectStreakRewards}
            className="mt-3 min-h-11 w-full rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground active:scale-[0.98]"
          >
            Resgatar +{streak.pending.reduce((total, item) => total + item.reward, 0)} ATP
          </button>
        )}
      </WeekCard>

      <FarmHomeCard farm={farm} farmName={profile.farmName} />
    </div>
  );
}

function LatestReading({
  latest,
  previous,
  min,
  max,
}: {
  latest: Measurement | null;
  previous: Measurement | null;
  min: number;
  max: number;
}) {
  if (!latest) {
    return (
      <CozyCard variant="wood" className="p-5">
        <p className="text-sm font-medium text-white/75">Última glicemia</p>
        <p className="mt-3 font-display text-2xl font-bold">Nenhuma medição ainda</p>
        <p className="mt-1 text-sm text-white/75">
          Registre a primeira glicemia para acompanhar seus níveis.
        </p>
      </CozyCard>
    );
  }

  const value = latest.glucoseValue;
  const status = value < min ? "low" : value > max ? "high" : "ideal";

  const diff = previous ? value - previous.glucoseValue : null;
  const trend =
    diff === null ? null : Math.abs(diff) < 15 ? "estável" : diff > 0 ? "subindo" : "caindo";
  const when = `${relativeTime(latest)} · ${getPeriodLabel(latest.period)}`;

  if (status === "low") return <LowReading value={value} trend={trend} when={when} />;

  // Escala da barra: 40 a 250 mg/dL.
  const pos = (n: number) => Math.min(100, Math.max(0, ((n - 40) / 210) * 100));

  return (
    <CozyCard variant="wood" className="p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-white/80">Última glicemia</p>
        <span
          className={cn(
            "rounded-full px-3 py-1 text-sm font-semibold",
            status === "ideal"
              ? "bg-success text-success-foreground"
              : "bg-warning text-warning-foreground",
          )}
        >
          {status === "ideal" ? "Na meta" : "Acima da meta"}
        </span>
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <span className="tabular font-display text-7xl font-extrabold leading-none tracking-tighter">
          {value}
        </span>
        <span className="text-lg font-medium text-white/75">mg/dL{trend ? ` · ${trend}` : ""}</span>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-sm text-white/75">
        <Clock3 className="h-4 w-4" />
        {when}
      </p>

      <div className="relative mt-5 h-2 rounded-full bg-white/15" aria-hidden>
        <div
          className="absolute inset-y-0 rounded-full bg-[#8fd6a5]"
          style={{ left: `${pos(min)}%`, right: `${100 - pos(max)}%` }}
        />
        <div
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-hero bg-white shadow"
          style={{ left: `${pos(value)}%` }}
        />
      </div>
      <div className="relative mt-2 h-4 text-xs text-white/70">
        <span className="absolute -translate-x-1/2" style={{ left: `${pos(min)}%` }}>
          {min}
        </span>
        <span
          className="absolute -translate-x-1/2"
          style={{ left: `${(pos(min) + pos(max)) / 2}%` }}
        >
          sua meta
        </span>
        <span className="absolute -translate-x-1/2" style={{ left: `${pos(max)}%` }}>
          {max}
        </span>
      </div>

      {status === "high" && (
        <div className="mt-5 rounded-2xl bg-white/10 p-4">
          <p className="text-sm leading-relaxed">
            Acontece. Anotar o que você comeu ajuda a entender esse número depois.
          </p>
          <Link
            to="/app/history"
            className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold text-hero active:scale-[0.98]"
          >
            Anotar refeição
          </Link>
        </div>
      )}
    </CozyCard>
  );
}

const REMEASURE_MINUTES = 15;

// Tom claro e direto. Orientação clínica fica com a equipe de saúde: o app não inventa conduta.
function LowReading({ value, trend, when }: { value: number; trend: string | null; when: string }) {
  const [reminderSet, setReminderSet] = useState(false);

  function remindLater() {
    setReminderSet(true);
    toast(`Vamos te lembrar em ${REMEASURE_MINUTES} min (com o app aberto).`);
    window.setTimeout(
      () => toast.warning("Hora de medir a glicemia de novo.", { duration: Infinity }),
      REMEASURE_MINUTES * 60_000,
    );
  }

  return (
    <section
      role="alert"
      className="rounded-[1.5rem] border-2 border-[#b86b2e] bg-[#fdf1e4] p-5 text-[#1f1a17] dark:bg-[#2b1d10] dark:text-[#fbeee0]"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-[#8a4b12] dark:text-[#f2b27a]">Glicemia baixa</p>
        <span className="rounded-full bg-[#b86b2e] px-3 py-1 text-sm font-semibold text-white">
          Abaixo da meta
        </span>
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="tabular font-display text-6xl font-extrabold leading-none tracking-tighter">
          {value}
        </span>
        <span className="text-lg font-medium opacity-75">mg/dL{trend ? ` · ${trend}` : ""}</span>
      </div>
      <p className="mt-1 text-sm opacity-70">{when}</p>
      <p className="mt-3 text-base font-medium leading-snug">
        Siga agora o plano para glicemia baixa combinado com sua equipe de saúde.
      </p>
      <button
        type="button"
        onClick={remindLater}
        disabled={reminderSet}
        className="mt-4 min-h-12 w-full rounded-xl border-2 border-[#b86b2e] bg-white px-4 text-sm font-semibold text-[#8a4b12] active:scale-[0.98] disabled:opacity-60 dark:bg-transparent dark:text-[#f2b27a]"
      >
        {reminderSet ? `Lembrete em ${REMEASURE_MINUTES} min` : "Lembrar de medir de novo"}
      </button>
    </section>
  );
}

function TodayCard({ measurements, showNext }: { measurements: Measurement[]; showNext: boolean }) {
  const today = getTodayKey();
  const todayItems = measurements.filter((item) => item.date === today);
  const count = todayItems.length;
  const done = new Set(todayItems.map((item) => item.period));
  const hour = new Date().getHours();
  const pending = periods.filter((p) => p.id in PERIOD_HOURS && !done.has(p.id));
  const next = pending.find((p) => (PERIOD_HOURS[p.id] ?? 0) >= hour);

  const ratio = Math.min(1, count / DAILY_GOAL);
  const r = 26;
  const circumference = 2 * Math.PI * r;

  return (
    <CozyCard className="flex items-center gap-4">
      <div className="relative grid h-16 w-16 shrink-0 place-items-center">
        <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" className="stroke-muted" />
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="none"
            strokeWidth="7"
            strokeLinecap="round"
            className="stroke-primary transition-all duration-500"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - ratio)}
          />
        </svg>
        <span className="tabular font-display text-base font-bold">
          {Math.min(count, DAILY_GOAL)}/{DAILY_GOAL}
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-primary">Hoje</p>
        <h2 className="text-lg font-bold">
          {count >= DAILY_GOAL ? "Missão do dia completa!" : `${count} de ${DAILY_GOAL} medições`}
        </h2>
        {showNext && count < DAILY_GOAL && (
          <p className="text-sm text-muted-foreground">
            {next
              ? `Próxima: ${next.label.toLowerCase()}, ${PERIOD_HOURS[next.id]}h · +10 ATP na meta`
              : "Ei! Seu acompanhamento continua amanhã."}
          </p>
        )}
      </div>
    </CozyCard>
  );
}

function SevenDayStats({
  measurements,
  min,
  max,
}: {
  measurements: Measurement[];
  min: number;
  max: number;
}) {
  const from = daysAgoKey(6);
  const recent = measurements.filter((item) => item.date >= from);
  const average = recent.length
    ? Math.round(recent.reduce((sum, item) => sum + item.glucoseValue, 0) / recent.length)
    : null;
  const days = new Set(recent.map((item) => item.date)).size;
  const inRange = recent.filter((item) => item.glucoseValue >= min && item.glucoseValue <= max);
  const timeInRange = recent.length ? Math.round((inRange.length / recent.length) * 100) : 0;

  return (
    <div className="grid grid-cols-2 gap-3">
      <CozyCard>
        <p className="text-sm text-muted-foreground">Média · 7 dias</p>
        {average === null ? (
          <>
            <p className="mt-2 font-display text-3xl font-bold text-muted-foreground/50">—</p>
            <p className="mt-1 text-sm text-muted-foreground">Sem registros na semana</p>
          </>
        ) : (
          <>
            <p className="mt-2 flex items-baseline gap-1">
              <span className="tabular font-display text-3xl font-bold tracking-tight">
                {average}
              </span>
              <span className="text-sm text-muted-foreground">mg/dL</span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Com base em {recent.length} registro{recent.length === 1 ? "" : "s"}
            </p>
          </>
        )}
      </CozyCard>
      {days >= 3 ? (
        <CozyCard>
          <p className="text-sm text-muted-foreground">Tempo na meta</p>
          <p className="mt-2 flex items-baseline gap-0.5">
            <span className="tabular font-display text-3xl font-bold tracking-tight">
              {timeInRange}
            </span>
            <span className="text-sm text-muted-foreground">%</span>
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-[#22a06b]"
              style={{ width: `${timeInRange}%` }}
            />
          </div>
        </CozyCard>
      ) : (
        <div className="rounded-[1.5rem] border border-dashed border-border p-4">
          <p className="text-sm text-muted-foreground">Tempo na meta</p>
          <p className="mt-2 font-display text-3xl font-bold text-muted-foreground/40">—</p>
          <p className="mt-1 text-sm text-muted-foreground">Aparece após 3 dias de registros</p>
        </div>
      )}
    </div>
  );
}

function WeekCard({
  measurements,
  children,
}: {
  measurements: Measurement[];
  children?: React.ReactNode;
}) {
  const today = getTodayKey();
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const recorded = new Set(measurements.map((item) => item.date));
  const week = WEEKDAY_LABELS.map((label, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    const key = formatDateKey(date);
    return { label, key, done: recorded.has(key), isToday: key === today, past: key < today };
  });

  const doneCount = week.filter((day) => day.done).length;
  const missedPast = week.filter((day) => day.past && !day.done).length;
  const stillPossible = doneCount + week.filter((day) => !day.past && !day.done).length;
  const breaks = Math.max(0, 7 - WEEK_GOAL - missedPast);

  return (
    <CozyCard>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Esta semana</h2>
        <span className="text-sm text-muted-foreground">
          {doneCount} de {WEEK_GOAL} dias
        </span>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-1.5">
        {week.map((day) => (
          <div key={day.key} className="flex flex-col items-center gap-1.5">
            <span
              className={cn(
                "grid aspect-square w-full max-w-11 place-items-center rounded-full",
                day.done
                  ? "bg-primary text-primary-foreground"
                  : day.isToday
                    ? "border-2 border-dashed border-muted-foreground/40"
                    : "bg-muted",
              )}
            >
              {day.done && <Check className="h-4 w-4" strokeWidth={3} />}
            </span>
            <span
              className={cn(
                "text-xs",
                day.isToday ? "font-bold text-foreground" : "text-muted-foreground",
              )}
            >
              {day.label}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        {doneCount >= WEEK_GOAL ? (
          "Meta da semana batida! Cada nível conta."
        ) : stillPossible < WEEK_GOAL ? (
          "Dias difíceis acontecem. Na próxima semana a meta recomeça."
        ) : (
          <>
            Meta de {WEEK_GOAL} dias com registro. Dias difíceis acontecem: você tem{" "}
            <strong className="text-foreground">
              {breaks} folga{breaks === 1 ? "" : "s"}
            </strong>{" "}
            nesta semana.
          </>
        )}
      </p>
      {children}
    </CozyCard>
  );
}

function PlantSprite({ plant }: { plant: FarmPlant | null }) {
  if (!plant) {
    return (
      <span className="mb-1 h-6 w-6 rounded-full border-2 border-dashed border-[#5e8f6b]/50" />
    );
  }
  const health = getPlantHealth(plant);
  const dry = health === "thirsty" || health === "wilted";
  if (health === "dead" || plant.stage === "completed") {
    return <span className="text-3xl leading-none">{getFarmPlantIcon(plant)}</span>;
  }
  const size = { seed: 18, sprout: 28, growing: 40 }[plant.stage];
  return (
    <svg
      viewBox="0 0 40 44"
      style={{ height: size }}
      className={cn("w-auto", dry && "rotate-12 opacity-70 saturate-50")}
      aria-hidden
    >
      <path d="M20 44V20" stroke="#2f7d4f" strokeWidth="4" strokeLinecap="round" />
      <path d="M20 22C20 12 12 6 3 7C3 16 10 22 20 22Z" fill="#3f9a5f" />
      {plant.stage !== "seed" && (
        <path d="M20 18C20 8 28 2 37 3C37 12 30 18 20 18Z" fill="#2f7d4f" />
      )}
    </svg>
  );
}

function FarmHomeCard({ farm, farmName }: { farm: Farm; farmName: string }) {
  const plots = farm.plots.map((plot) => ({
    id: plot.id,
    plant: farm.plants.find((plant) => plant.id === plot.plantId) ?? null,
  }));
  const growing = farm.plants
    .filter((plant) => plant.stage !== "completed" && getPlantHealth(plant) !== "dead")
    .sort(
      (a, b) =>
        b.currentGrowth / b.growthRequiredRecords - a.currentGrowth / a.growthRequiredRecords,
    );
  const next = growing[0] ?? null;
  const ready = farm.plants.some((plant) => plant.stage === "completed");
  const thirsty = farm.plants.some((plant) => {
    const health = getPlantHealth(plant);
    return health === "thirsty" || health === "wilted";
  });
  const left = next ? next.growthRequiredRecords - next.currentGrowth : 0;

  return (
    <section className="rounded-[1.5rem] bg-[#e6f0e4] p-5 dark:bg-[#15291f]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[#2f7d4f] dark:text-[#8fd6a5]">Sua fazenda</p>
          <h2 className="text-xl font-bold">{farmName}</h2>
        </div>
        <Link
          to="/app/farm"
          className="text-sm font-semibold text-[#2f7d4f] underline-offset-4 hover:underline dark:text-[#8fd6a5]"
        >
          Ver fazenda
        </Link>
      </div>

      <div className="relative mt-5">
        <div className="absolute inset-x-0 bottom-0 h-7 rounded-full bg-[#d3e3d0] dark:bg-[#1e3a2b]" />
        <div
          className="relative grid items-end gap-2 px-1 pb-1.5"
          style={{ gridTemplateColumns: `repeat(${plots.length}, minmax(0, 1fr))` }}
        >
          {plots.map(({ id, plant }) => (
            <div key={id} className="flex flex-col items-center">
              <div className="flex h-11 items-end">
                <PlantSprite plant={plant} />
              </div>
              <span className="h-4 w-full rounded-full bg-[#a9784f]" />
            </div>
          ))}
        </div>
      </div>

      {next ? (
        <>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#cfe0cc] dark:bg-[#1e3a2b]">
            <div
              className="h-full rounded-full bg-[#2f7d4f]"
              style={{ width: `${(next.currentGrowth / next.growthRequiredRecords) * 100}%` }}
            />
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Faltam{" "}
            <strong className="text-foreground">
              {left} registro{left === 1 ? "" : "s"}
            </strong>{" "}
            para {next.name.toLowerCase()} ficar pronta.
          </p>
        </>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          {ready
            ? "Tem colheita pronta esperando por você."
            : "Use seus ATP para plantar uma semente."}
        </p>
      )}
      {thirsty && (
        <p className="mt-2 text-sm font-semibold text-warning-foreground">
          Suas plantas estão com sede. Um registro rega todas.
        </p>
      )}
    </section>
  );
}
