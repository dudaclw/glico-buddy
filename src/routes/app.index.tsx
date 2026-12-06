import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock3,
  Plus,
  UserPlus,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CozyCard } from "@/components/cozy";
import { FirstRun } from "@/components/FirstRun";
import { HealthPrompt } from "@/components/HealthPrompt";
import { NiveloMark } from "@/components/NiveloMark";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useFarm } from "@/hooks/useFarm";
import { useMeasurements } from "@/hooks/useMeasurements";
import { useProfile } from "@/hooks/useProfile";
import { useRewards } from "@/hooks/useRewards";
import { useStreak } from "@/hooks/useStreak";
import { cn } from "@/lib/utils";
import { consumeJustOnboarded } from "@/services/milestones";
import {
  dayCompleteMessage,
  homeTitle,
  ofSubject,
  recordedByLine,
  reminderMessage,
} from "@/services/careMessages";
import {
  getCareProfilesState,
  isCaregiverView,
  setActiveCareProfile,
  type Article,
} from "@/services/profile";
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

type Trend = "estável" | "subindo" | "caindo";
const TREND_ICONS: Record<Trend, LucideIcon> = {
  estável: ArrowRight,
  subindo: ArrowUpRight,
  caindo: ArrowDownRight,
};
type Subject = { name: string; article?: Article; generic?: boolean };

const TREND_LABELS: Record<Trend, string> = {
  estável: "Estável",
  subindo: "Subindo",
  caindo: "Caindo",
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
  // Chegando do onboarding: os cartões sobem um de cada vez (uma vez só).
  const [arriving, setArriving] = useState(false);
  useEffect(() => setArriving(consumeJustOnboarded()), []);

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

  // Perfil cuidador: o app fala com o responsável sobre a criança, pelo nome dela.
  const caring = isCaregiverView(profile);
  // Sem nome ainda, fala "a criança" em vez de cair no texto do adulto.
  const subject: Subject | undefined = caring
    ? profile.name.trim()
      ? { name: profile.name, article: profile.article }
      : { name: "criança", article: "a", generic: true }
    : undefined;
  const firstName = capitalizeFirst(caring ? profile.caregiverName : profile.name);
  const pendingReward = streak.pending.reduce((total, item) => total + item.reward, 0);
  const atp = (
    <span className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm font-bold">
      <Zap className="h-4 w-4 text-warning-foreground" strokeWidth={2.2} aria-hidden />
      <span className="tabular">{rewards.careDrops}</span> ATP
    </span>
  );

  return (
    <div className={cn("space-y-4 pb-2", arriving && "arrive")}>
      {subject ? (
        <header className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-3">
            <NiveloMark className="h-8 shrink-0" />
            {atp}
          </div>
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-medium text-muted-foreground">
              {firstName ? `${greeting}, ${firstName}` : `${greeting}!`}
            </p>
            <ProfileSwitcher subject={subject} />
          </div>
        </header>
      ) : (
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <NiveloMark className="h-7 shrink-0" />
            <div className="leading-tight">
              <p className="text-[13px] font-medium text-muted-foreground">
                {firstName ? `${greeting},` : `${greeting}!`}
              </p>
              <p className="text-xl font-extrabold tracking-[-0.01em]">
                {firstName || "Vamos acompanhar seus níveis?"}
              </p>
            </div>
          </div>
          {atp}
        </header>
      )}

      <HealthPrompt />

      <LatestReading
        latest={measurements[0] ?? null}
        previous={measurements[1] ?? null}
        min={profile.targetMin}
        max={profile.targetMax}
        subject={subject}
      />

      <Link
        to="/app/new"
        className="flex h-[60px] items-center justify-center gap-2.5 rounded-[18px] bg-primary px-5 text-[17px] font-bold text-primary-foreground transition hover:brightness-105 active:scale-[0.98]"
      >
        <Plus className="h-[22px] w-[22px]" strokeWidth={2.6} />
        {subject ? `Registrar glicemia ${ofSubject(subject)}` : "Registrar glicemia"}
      </Link>

      <FirstRun measurements={measurements} />

      <TodayCard measurements={measurements} showNext={profile.reminders} subject={subject} />

      <SevenDayStats measurements={measurements} min={profile.targetMin} max={profile.targetMax} />

      <WeekCard measurements={measurements}>
        {streakMessage && (
          <p className="rounded-xl bg-secondary px-3 py-2 text-sm font-semibold text-secondary-foreground">
            {streakMessage}
          </p>
        )}
        {pendingReward > 0 && (
          <button
            type="button"
            onClick={collectStreakRewards}
            className="min-h-11 w-full rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground active:scale-[0.98]"
          >
            Resgatar +{pendingReward} ATP de constância
          </button>
        )}
      </WeekCard>

      <FarmHomeCard farm={farm} farmName={profile.farmName} />
    </div>
  );
}

function capitalizeFirst(name: string) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first.charAt(0).toUpperCase() + first.slice(1);
}

// "Como a Lia está hoje?" + troca de perfil (irmãos) e atalho para criar outro perfil.
function ProfileSwitcher({ subject }: { subject: Subject }) {
  const navigate = useNavigate();
  const { profiles, activeId } = getCareProfilesState();
  const current = activeId ?? profiles[0]?.id;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${homeTitle(subject)} Toque para trocar de perfil`}
        className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-xl text-left text-foreground"
      >
        <span className="text-2xl font-extrabold tracking-[-0.01em]">{homeTitle(subject)}</span>
        <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={2.2} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56 rounded-2xl p-1.5">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Perfis</DropdownMenuLabel>
        {profiles.map((item) => (
          <DropdownMenuItem
            key={item.id}
            onSelect={() => setActiveCareProfile(item.id)}
            className="min-h-11 gap-2.5 rounded-xl text-[15px] font-semibold"
          >
            <span
              aria-hidden
              className="grid h-8 w-8 place-items-center rounded-full bg-secondary text-[13px] font-extrabold text-secondary-foreground"
            >
              {capitalizeFirst(item.name).charAt(0) || "?"}
            </span>
            <span className="flex-1">{capitalizeFirst(item.name) || "Sem nome"}</span>
            {item.id === current && <Check className="h-4 w-4 text-primary" aria-label="Aberto" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => void navigate({ to: "/onboarding", search: { novo: 1 } })}
          className="min-h-11 gap-2.5 rounded-xl text-[15px] font-semibold text-primary"
        >
          <UserPlus className="h-5 w-5" />
          Adicionar criança
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function StatusChip({ label, className }: { label: string; className: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold",
        className,
      )}
    >
      <span className="h-2 w-2 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}

function LatestReading({
  latest,
  previous,
  min,
  max,
  subject,
}: {
  latest: Measurement | null;
  previous: Measurement | null;
  min: number;
  max: number;
  subject?: Subject;
}) {
  const label = subject ? `Última glicemia ${ofSubject(subject)}` : "Última glicemia";
  if (!latest) {
    return (
      <section className="flex flex-col gap-2 rounded-3xl bg-hero px-[22px] pb-5 pt-[22px] text-white">
        <p className="text-sm font-semibold text-hero-muted">{label}</p>
        <p className="text-2xl font-extrabold tracking-[-0.01em]">Nenhuma medição ainda</p>
        <p className="text-sm text-hero-muted">
          {subject
            ? `Registre a primeira glicemia ${ofSubject(subject)} para acompanhar.`
            : "Registre a primeira glicemia para acompanhar seus níveis."}
        </p>
      </section>
    );
  }

  const value = latest.glucoseValue;
  const status = value < min ? "low" : value > max ? "high" : "ideal";

  const diff = previous ? value - previous.glucoseValue : null;
  const trend: Trend | null =
    diff === null ? null : Math.abs(diff) < 15 ? "estável" : diff > 0 ? "subindo" : "caindo";
  const recorded = subject ? recordedByLine(latest.recordedBy) : "";
  const when = [relativeTime(latest), getPeriodLabel(latest.period), recorded]
    .filter(Boolean)
    .join(" · ");

  if (status === "low") return <LowReading value={value} trend={trend} when={when} />;

  // Escala da barra: 40 a 250 mg/dL.
  const pos = (n: number) => Math.min(100, Math.max(0, ((n - 40) / 210) * 100));
  const TrendIcon = trend ? TREND_ICONS[trend] : null;

  return (
    <section className="flex flex-col gap-3.5 rounded-3xl bg-hero px-[22px] pb-5 pt-[22px] text-white">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-hero-muted">{label}</p>
        {status === "ideal" ? (
          <StatusChip label="Na meta" className="bg-success text-success-foreground" />
        ) : (
          <StatusChip label="Acima da meta" className="bg-warning text-warning-foreground" />
        )}
      </div>

      <div className="flex items-end gap-2.5">
        <span className="tabular text-[64px] font-extrabold leading-[0.9] tracking-[-0.03em]">
          {value}
        </span>
        <span className="pb-1.5 text-base font-semibold text-hero-muted">mg/dL</span>
        {trend && TrendIcon && (
          <span className="ml-auto flex items-center gap-1 pb-1.5 text-sm font-semibold">
            <TrendIcon className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden />
            {TREND_LABELS[trend]}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1.5" aria-hidden>
        <div className="relative h-2 rounded-full bg-hero-track">
          <div
            className="absolute inset-y-0 rounded-full bg-[#7FD3A0]"
            style={{ left: `${pos(min)}%`, right: `${100 - pos(max)}%` }}
          />
          {/* A bolinha anda só dentro da barra: nas pontas (ex.: 500 mg/dL) ela não vaza do cartão. */}
          <div
            className="absolute top-1/2 h-[18px] w-[18px] -translate-y-1/2 rounded-full border-[3px] border-hero bg-white"
            style={{ left: `calc(${pos(value)}% - ${(pos(value) / 100) * 18}px)` }}
          />
        </div>
        <div className="relative h-4 text-xs font-medium text-hero-muted">
          <span className="absolute -translate-x-1/2" style={{ left: `${pos(min)}%` }}>
            {min}
          </span>
          <span
            className="absolute -translate-x-1/2"
            style={{ left: `${(pos(min) + pos(max)) / 2}%` }}
          >
            {subject ? `meta ${ofSubject(subject)}` : "sua meta"}
          </span>
          <span className="absolute -translate-x-1/2" style={{ left: `${pos(max)}%` }}>
            {max}
          </span>
        </div>
      </div>

      {status === "high" && (
        <div className="flex flex-col gap-2 rounded-[14px] bg-white/10 px-3.5 py-3">
          <p className="text-sm leading-relaxed">
            Acontece. Anotar o que você comeu ajuda a entender esse número depois.
          </p>
          <Link
            to="/app/history"
            className="inline-flex min-h-11 items-center self-start rounded-xl bg-white px-4 text-sm font-bold text-hero active:scale-[0.98]"
          >
            Adicionar refeição
          </Link>
        </div>
      )}

      <p className="flex items-center gap-2 border-t border-hero-track pt-3 text-sm text-hero-muted">
        <Clock3 className="h-4 w-4" aria-hidden />
        {when}
      </p>
    </section>
  );
}

const REMEASURE_MINUTES = 15;

// Tom claro e direto. Orientação clínica fica com a equipe de saúde: o app não inventa conduta.
function LowReading({ value, trend, when }: { value: number; trend: Trend | null; when: string }) {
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
      className="flex flex-col gap-2.5 rounded-[22px] border-2 border-status-low bg-status-low-surface px-5 py-[18px] text-foreground"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-status-low-foreground">Glicemia baixa</p>
        <span className="rounded-full bg-status-low-strong px-3 py-1.5 text-[13px] font-bold text-white">
          Abaixo da meta
        </span>
      </div>
      <div className="flex items-end gap-2">
        <span className="tabular text-[52px] font-extrabold leading-[0.9]">{value}</span>
        <span className="pb-1 text-[15px] font-semibold text-status-low-muted">
          mg/dL{trend ? ` · ${trend}` : ""}
        </span>
      </div>
      <p className="text-sm text-status-low-muted">{when}</p>
      <p className="text-[15px] font-medium leading-snug">
        Siga agora o plano para glicemia baixa combinado com sua equipe de saúde.
      </p>
      <button
        type="button"
        onClick={remindLater}
        disabled={reminderSet}
        className="min-h-12 w-full rounded-[14px] border border-status-low bg-card px-4 text-[15px] font-bold text-status-low-foreground active:scale-[0.98] disabled:opacity-60 dark:bg-transparent"
      >
        {reminderSet ? `Lembrete em ${REMEASURE_MINUTES} min` : "Lembrar de medir de novo"}
      </button>
    </section>
  );
}

function TodayCard({
  measurements,
  showNext,
  subject,
}: {
  measurements: Measurement[];
  showNext: boolean;
  subject?: Subject;
}) {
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
  const shown = Math.min(count, DAILY_GOAL);

  return (
    <CozyCard className="flex items-center gap-4">
      <svg
        viewBox="0 0 64 64"
        className="h-16 w-16 shrink-0"
        role="img"
        aria-label={`${shown} de ${DAILY_GOAL} medições hoje`}
      >
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="8" className="stroke-muted" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          className="stroke-primary transition-all duration-500"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
          transform="rotate(-90 32 32)"
        />
        <text
          x="32"
          y="37"
          textAnchor="middle"
          className="fill-foreground text-base font-extrabold"
        >
          {shown}/{DAILY_GOAL}
        </text>
      </svg>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-[13px] font-bold text-primary">Hoje</p>
        <h2 className="text-[17px] font-bold">
          {count >= DAILY_GOAL
            ? subject
              ? dayCompleteMessage(subject)
              : "Missão do dia completa!"
            : count === 0 && subject
              ? reminderMessage(subject)
              : `${count} de ${DAILY_GOAL} medições`}
        </h2>
        {showNext && count < DAILY_GOAL && (
          <p className="text-sm text-muted-foreground">
            {next
              ? `Próxima: ${next.label.toLowerCase()}, ${PERIOD_HOURS[next.id]}h · +10 ATP`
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

  const card = "flex flex-col gap-1.5 rounded-[20px] p-4";
  const label = "text-[13px] font-semibold text-muted-foreground";
  const big = "tabular text-[28px] font-extrabold leading-none";

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className={cn(card, "border border-border bg-card")}>
        <p className={label}>Média · 7 dias</p>
        {average === null ? (
          <>
            <p className={cn(big, "text-[#9AA1B0]")}>—</p>
            <p className="text-[13px] text-muted-foreground">Sem registros na semana</p>
          </>
        ) : (
          <>
            <p className={big}>
              {average}
              <span className="text-[13px] font-semibold text-muted-foreground"> mg/dL</span>
            </p>
            <p className="text-[13px] text-muted-foreground">
              Com base em {recent.length} registro{recent.length === 1 ? "" : "s"}
            </p>
          </>
        )}
      </div>
      {days >= 3 ? (
        <div className={cn(card, "border border-border bg-card")}>
          <p className={label}>Tempo na meta</p>
          <p className={big}>
            {timeInRange}
            <span className="text-[13px] font-semibold text-muted-foreground">%</span>
          </p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-[#2E9A5B]"
              style={{ width: `${timeInRange}%` }}
            />
          </div>
        </div>
      ) : (
        <div
          className={cn(card, "border border-dashed border-[#D9CFC0] bg-card dark:border-border")}
        >
          <p className={label}>Tempo na meta</p>
          <p className={cn(big, "text-[#9AA1B0]")}>—</p>
          <p className="text-[13px] text-muted-foreground">Aparece após 3 dias de registros</p>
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
    <CozyCard className="flex flex-col gap-3.5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[17px] font-bold">Esta semana</h2>
        <span className="text-sm font-semibold text-muted-foreground">
          {doneCount} de {WEEK_GOAL} dias
        </span>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {week.map((day) => (
          <div key={day.key} className="flex flex-col items-center gap-1.5">
            <span
              className={cn(
                "grid h-[34px] w-[34px] place-items-center rounded-full",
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
                day.isToday || day.done ? "font-bold text-foreground" : "text-muted-foreground",
              )}
            >
              {day.label}
            </span>
          </div>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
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
    return <span className="mb-1 h-5 w-5 rounded-full border-2 border-dashed border-[#7FA88C]" />;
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
      <path d="M20 44V20" stroke="#2E7A4D" strokeWidth="4" strokeLinecap="round" />
      <path d="M20 22C20 12 12 6 3 7C3 16 10 22 20 22Z" fill="#4FA36D" />
      {plant.stage !== "seed" && (
        <path d="M20 18C20 8 28 2 37 3C37 12 30 18 20 18Z" fill="#2E7A4D" />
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
    <section className="flex flex-col gap-3.5 rounded-3xl bg-[#E6F1EA] p-[18px] dark:bg-[#15291f]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <p className="text-[13px] font-bold text-[#2E7A4D] dark:text-[#8fd6a5]">Sua fazenda</p>
          <h2 className="text-lg font-extrabold">{farmName}</h2>
        </div>
        <Link
          to="/app/farm"
          className="flex min-h-11 items-center text-sm font-bold text-[#1F5C38] underline-offset-4 hover:underline dark:text-[#8fd6a5]"
        >
          Ver fazenda
        </Link>
      </div>

      <div className="relative">
        <div className="absolute inset-x-0 bottom-0 h-[30px] rounded-[14px] bg-[#CFE3D5] dark:bg-[#1e3a2b]" />
        <div
          className="relative grid items-end gap-2.5 px-3 pb-3"
          style={{ gridTemplateColumns: `repeat(${plots.length}, minmax(0, 1fr))` }}
        >
          {plots.map(({ id, plant }) => (
            <div key={id} className="flex flex-col items-center">
              <div className="flex h-11 items-end">
                <PlantSprite plant={plant} />
              </div>
              <span className="h-3.5 w-full rounded-full bg-[#A57C52]" />
            </div>
          ))}
        </div>
      </div>

      {next ? (
        <div className="flex flex-col gap-1.5">
          <div className="h-2 overflow-hidden rounded-full bg-[#CFE3D5] dark:bg-[#1e3a2b]">
            <div
              className="h-full rounded-full bg-[#2E7A4D]"
              style={{ width: `${(next.currentGrowth / next.growthRequiredRecords) * 100}%` }}
            />
          </div>
          <p className="text-sm text-[#2F4A3A] dark:text-muted-foreground">
            Faltam{" "}
            <strong>
              {left} registro{left === 1 ? "" : "s"}
            </strong>{" "}
            para {next.name.toLowerCase()} ficar pronta.
          </p>
        </div>
      ) : (
        <p className="text-sm text-[#2F4A3A] dark:text-muted-foreground">
          {ready
            ? "Tem colheita pronta esperando por você."
            : "Use seus ATP para plantar uma semente."}
        </p>
      )}
      {thirsty && (
        <p className="text-sm font-semibold text-warning-foreground">
          Suas plantas estão com sede. Um registro rega todas.
        </p>
      )}
    </section>
  );
}
