import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Download, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CozyCard } from "@/components/cozy";
import { useMeasurements } from "@/hooks/useMeasurements";
import { useProfile } from "@/hooks/useProfile";
import { cn } from "@/lib/utils";
import { isHealthRecordComplete } from "@/services/healthRecord";
import { getPeriodLabel, type Measurement, type PeriodId } from "@/types/measurement";
import { formatDateKey } from "@/utils/measurementCalculations";

export const Route = createFileRoute("/app/reports")({
  component: Reports,
});

const RANGES = [7, 30, 90] as const;
type RangeDays = (typeof RANGES)[number];

// Cores com claridades diferentes, para dar para distinguir sem depender só do matiz.
const LOW = "#9a3412";
const IN = "#22a06b";
const HIGH = "#f2a33a";
const DOT = "#0866e8";

// Momentos agrupados para leitura rápida. Café da manhã/tarde ficam em "Outros"
// porque o registro não diz se foi antes ou depois de comer.
const MOMENTS: Array<{ label: string; periods: PeriodId[] }> = [
  { label: "Jejum", periods: ["jejum"] },
  { label: "Antes de comer", periods: ["antes_cafe", "antes_almoco", "antes_jantar"] },
  { label: "Depois de comer", periods: ["depois_cafe", "depois_almoco", "depois_jantar"] },
  { label: "Antes de dormir", periods: ["antes_dormir"] },
  { label: "Madrugada", periods: ["madrugada"] },
  { label: "Outros", periods: ["cafe_manha", "cafe_tarde", "outro"] },
];

function daysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

function shortDate(date: Date) {
  return date
    .toLocaleDateString("pt-BR", { day: "numeric", month: "short" })
    .replace(".", "")
    .replace(" de ", " ");
}

function weekdayTime(item: Measurement) {
  const day = new Date(`${item.date}T12:00:00`)
    .toLocaleDateString("pt-BR", { weekday: "short" })
    .replace(".", "");
  const label = day.charAt(0).toUpperCase() + day.slice(1);
  return item.time ? `${label}, ${item.time}` : label;
}

function Reports() {
  const { measurements } = useMeasurements();
  const { profile } = useProfile();
  const [range, setRange] = useState<RangeDays>(7);
  // "Hoje" depende do fuso do aparelho; renderiza só no cliente para não divergir do SSR.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="min-h-[60vh]" />;

  const min = profile.targetMin;
  const max = profile.targetMax;
  const from = daysAgo(range - 1);
  const fromKey = formatDateKey(from);
  const toKey = formatDateKey(new Date());
  const list = measurements.filter((item) => item.date >= fromKey && item.date <= toKey);

  return (
    <div className="space-y-4 pb-2 pt-2">
      <header>
        <h1 className="text-3xl font-bold">Relatórios</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {shortDate(from)} – {shortDate(new Date())} · {list.length} mediç
          {list.length === 1 ? "ão" : "ões"}
        </p>
      </header>

      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-muted p-1" role="tablist">
        {RANGES.map((days) => (
          <button
            key={days}
            type="button"
            role="tab"
            aria-selected={range === days}
            onClick={() => setRange(days)}
            className={cn(
              "min-h-11 rounded-xl text-sm font-semibold transition",
              range === days ? "bg-card text-foreground shadow-tile" : "text-muted-foreground",
            )}
          >
            {days} dias
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <CozyCard className="text-center">
          <p className="font-semibold">Nenhuma medição neste período.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Seus relatórios aparecem a partir do primeiro registro.
          </p>
        </CozyCard>
      ) : (
        <>
          <TimeInRange list={list} min={min} max={max} />
          <ScatterCard list={list} range={range} min={min} max={max} />
          <PatternCard list={list} range={range} min={min} max={max} />
          <MomentAverages list={list} min={min} max={max} />
          <Summary list={list} />
        </>
      )}

      <ConsultCard measurements={list} range={range} startDate={fromKey} endDate={toKey} />
    </div>
  );
}

function TimeInRange({ list, min, max }: { list: Measurement[]; min: number; max: number }) {
  const pct = (n: number) => Math.round((n / list.length) * 100);
  const low = pct(list.filter((item) => item.glucoseValue < min).length);
  const high = pct(list.filter((item) => item.glucoseValue > max).length);
  const inRange = 100 - low - high;
  const parts = [
    { label: "Abaixo", value: low, color: LOW },
    { label: "Na meta", value: inRange, color: IN },
    { label: "Acima", value: high, color: HIGH },
  ];

  return (
    <CozyCard>
      <p className="text-sm text-muted-foreground">
        Tempo na meta ({min}–{max})
      </p>
      <p className="mt-1 flex items-baseline gap-2">
        <span className="tabular font-display text-6xl font-extrabold tracking-tighter">
          {inRange}%
        </span>
        <span className="text-sm text-muted-foreground">das medições</span>
      </p>
      <div className="mt-3 flex h-3 gap-0.5 overflow-hidden rounded-full">
        {parts.map(
          (part) =>
            part.value > 0 && (
              <div key={part.label} style={{ width: `${part.value}%`, background: part.color }} />
            ),
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {parts.map((part) => (
          <span key={part.label} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: part.color }} />
            <span className="text-muted-foreground">{part.label}</span>
            <strong className="tabular">{part.value}%</strong>
          </span>
        ))}
      </div>
    </CozyCard>
  );
}

function ScatterCard({
  list,
  range,
  min,
  max,
}: {
  list: Measurement[];
  range: RangeDays;
  min: number;
  max: number;
}) {
  const [selected, setSelected] = useState<Measurement | null>(null);

  const W = 320;
  const H = 210;
  const left = 34;
  const right = 8;
  const top = 10;
  const bottom = 30;
  const yMax = Math.max(
    250,
    Math.min(400, Math.ceil(Math.max(...list.map((m) => m.glucoseValue)) / 50) * 50),
  );
  const yMin = 40;
  const y = (v: number) =>
    top + (1 - (Math.min(v, yMax) - yMin) / (yMax - yMin)) * (H - top - bottom);
  const startDay = daysAgo(range - 1);
  startDay.setHours(0, 0, 0, 0);
  const dayWidth = (W - left - right) / range;
  const x = (item: Measurement) => {
    const at = new Date(`${item.date}T${item.time || "12:00"}:00`);
    const days = (at.getTime() - startDay.getTime()) / 86_400_000;
    return left + Math.min(range - 0.05, Math.max(0.05, days)) * dayWidth;
  };

  const tickEvery = range === 7 ? 1 : range === 30 ? 6 : 15;
  const ticks = Array.from({ length: range }, (_, index) => index).filter(
    (index) => (range - 1 - index) % tickEvery === 0,
  );

  return (
    <CozyCard>
      <h2 className="text-lg font-bold">Medições do período</h2>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-3 w-full"
        role="group"
        aria-label="Gráfico das medições"
      >
        <rect
          x={left}
          y={y(max)}
          width={W - left - right}
          height={y(min) - y(max)}
          fill={IN}
          opacity={0.1}
        />
        {[yMax, max, min].map((value) => (
          <g key={value}>
            <line
              x1={left}
              x2={W - right}
              y1={y(value)}
              y2={y(value)}
              stroke={value === yMax ? "currentColor" : IN}
              strokeOpacity={value === yMax ? 0.12 : 0.7}
              strokeDasharray={value === yMax ? undefined : "4 4"}
            />
            <text
              x={left - 6}
              y={y(value) + 4}
              textAnchor="end"
              className={cn("fill-muted-foreground text-[10px]", value !== yMax && "font-semibold")}
            >
              {value}
            </text>
          </g>
        ))}
        {ticks.map((index) => {
          const date = new Date(startDay);
          date.setDate(startDay.getDate() + index);
          const isToday = index === range - 1;
          const label =
            range === 7
              ? isToday
                ? "Hoje"
                : date.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")
              : date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
          return (
            <text
              key={index}
              x={left + (index + 0.5) * dayWidth}
              y={H - 8}
              textAnchor="middle"
              className={cn(
                "text-[10px] capitalize",
                isToday ? "fill-foreground font-bold" : "fill-muted-foreground",
              )}
            >
              {label}
            </text>
          );
        })}
        {list.map((item) => {
          const cx = x(item);
          const cy = y(item.glucoseValue);
          const status = item.glucoseValue < min ? "low" : item.glucoseValue > max ? "high" : "in";
          const active = selected?.id === item.id;
          const size = active ? 7 : 5.5;
          return (
            <g
              key={item.id}
              role="button"
              tabIndex={0}
              aria-label={`${item.glucoseValue} mg/dL, ${weekdayTime(item)}, ${getPeriodLabel(item.period)}`}
              onClick={() => setSelected(active ? null : item)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") setSelected(active ? null : item);
              }}
              className="cursor-pointer outline-none"
            >
              <circle cx={cx} cy={cy} r={11} fill="transparent" />
              {status === "in" ? (
                <circle
                  cx={cx}
                  cy={cy}
                  r={size * 0.75}
                  fill={DOT}
                  stroke={active ? "white" : "none"}
                  strokeWidth={2}
                />
              ) : (
                <path
                  d={
                    status === "high"
                      ? `M${cx} ${cy - size} L${cx + size} ${cy + size * 0.7} L${cx - size} ${cy + size * 0.7}Z`
                      : `M${cx} ${cy + size} L${cx + size} ${cy - size * 0.7} L${cx - size} ${cy - size * 0.7}Z`
                  }
                  fill={status === "high" ? HIGH : LOW}
                  stroke={active ? "white" : "none"}
                  strokeWidth={1.5}
                />
              )}
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: DOT }} /> Na meta
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span style={{ color: HIGH }}>▲</span> Acima
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span style={{ color: LOW }}>▼</span> Abaixo
        </span>
      </div>
      <p className="mt-2 min-h-5 text-sm text-muted-foreground" aria-live="polite">
        {selected ? (
          <>
            <strong className="text-foreground">{selected.glucoseValue} mg/dL</strong> ·{" "}
            {weekdayTime(selected)} · {getPeriodLabel(selected.period)}
          </>
        ) : (
          "Toque num ponto para ver hora e momento"
        )}
      </p>
    </CozyCard>
  );
}

function momentStats(list: Measurement[], min: number, max: number) {
  return MOMENTS.map((moment) => {
    const items = list.filter((item) => moment.periods.includes(item.period));
    return {
      label: moment.label,
      count: items.length,
      above: items.filter((item) => item.glucoseValue > max).length,
      below: items.filter((item) => item.glucoseValue < min).length,
      average: items.length
        ? Math.round(items.reduce((sum, item) => sum + item.glucoseValue, 0) / items.length)
        : null,
    };
  }).filter((moment) => moment.count > 0);
}

function PatternCard({
  list,
  range,
  min,
  max,
}: {
  list: Measurement[];
  range: RangeDays;
  min: number;
  max: number;
}) {
  const stats = momentStats(list, min, max);
  // Baixas primeiro (mais importantes); depois altas recorrentes no mesmo momento.
  const low = stats
    .filter((s) => s.below >= 2)
    .sort((a, b) => b.below / b.count - a.below / a.count)[0];
  const high = stats
    .filter((s) => s.count >= 3 && s.above / s.count >= 0.5)
    .sort((a, b) => b.above / b.count - a.above / a.count)[0];
  const title = range === 7 ? "Padrão da semana" : "Padrão do período";

  if (!low && !high) {
    return (
      <section className="rounded-[1.5rem] bg-success p-5 text-success-foreground">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-1 font-display text-lg font-bold">
          Nenhum momento do dia ficou fora da meta com frequência.
        </p>
      </section>
    );
  }

  const pick = low ?? high!;
  const count = low ? pick.below : pick.above;
  const where = pick.label === "Jejum" ? "Em jejum" : pick.label;

  return (
    <section className="rounded-[1.5rem] bg-[#fdf1e4] p-5 dark:bg-[#2b1d10]">
      <p className="text-sm font-semibold text-[#8a4b12] dark:text-[#f2b27a]">{title}</p>
      <p className="mt-1 font-display text-lg font-bold leading-snug">
        {where}, {count} de {pick.count} medições ficaram {low ? "abaixo" : "acima"} da meta.
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        Pode ser um bom assunto para a próxima consulta.
      </p>
    </section>
  );
}

function MomentAverages({ list, min, max }: { list: Measurement[]; min: number; max: number }) {
  const stats = momentStats(list, min, max);
  return (
    <CozyCard>
      <h2 className="text-lg font-bold">Média por momento</h2>
      <div className="mt-4 grid gap-3">
        {stats.map((s) => {
          const value = s.average ?? 0;
          const color = value > max ? HIGH : value < min ? LOW : DOT;
          return (
            <div key={s.label} className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3">
              <span className="text-sm text-muted-foreground">{s.label}</span>
              <span className="h-2 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${Math.min(100, (value / 300) * 100)}%`, background: color }}
                />
              </span>
              <span className="tabular text-right font-semibold">{value}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-sm text-muted-foreground">Valores em mg/dL</p>
    </CozyCard>
  );
}

function Summary({ list }: { list: Measurement[] }) {
  const average = Math.round(list.reduce((sum, item) => sum + item.glucoseValue, 0) / list.length);
  const lowest = list.reduce((a, b) => (b.glucoseValue < a.glucoseValue ? b : a));
  const highest = list.reduce((a, b) => (b.glucoseValue > a.glucoseValue ? b : a));
  const items = [
    { label: "Média", value: average, helper: "mg/dL" },
    { label: "Menor", value: lowest.glucoseValue, helper: weekdayTime(lowest) },
    { label: "Maior", value: highest.glucoseValue, helper: weekdayTime(highest) },
  ];
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {items.map((item) => (
        <CozyCard key={item.label} className="p-3.5">
          <p className="text-sm text-muted-foreground">{item.label}</p>
          <p className="tabular mt-1 font-display text-2xl font-bold tracking-tight">
            {item.value}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.helper}</p>
        </CozyCard>
      ))}
    </div>
  );
}

function ConsultCard({
  measurements,
  range,
  startDate,
  endDate,
}: {
  measurements: Measurement[];
  range: RangeDays;
  startDate: string;
  endDate: string;
}) {
  const { profile } = useProfile();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const fileName = `nivelo-diario-${startDate}-a-${endDate}.pdf`;

  async function buildPdf() {
    // Carrega o jsPDF só quando precisa: deixa a tela leve e fora do SSR.
    const { buildGlucoseDiaryPdf } = await import("@/utils/glucosePdf");
    const sorted = measurements
      .slice()
      .sort((a, b) => `${a.date}${a.time ?? ""}`.localeCompare(`${b.date}${b.time ?? ""}`));
    return buildGlucoseDiaryPdf(sorted, startDate, endDate, profile);
  }

  function nudgeHealthRecord() {
    if (!isHealthRecordComplete(profile.healthRecord)) {
      toast("Sua ficha de saúde está incompleta", {
        description: "Com ela, o médico vê seu histórico junto com as medições.",
        action: { label: "Completar ficha", onClick: () => void navigate({ to: "/app/health" }) },
      });
    }
  }

  async function download() {
    setBusy(true);
    try {
      (await buildPdf()).save(fileName);
      toast.success(`PDF gerado com ${measurements.length} medições.`);
      nudgeHealthRecord();
    } catch {
      toast.error("Não foi possível gerar o PDF. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    setBusy(true);
    try {
      const doc = await buildPdf();
      const file = new File([doc.output("blob")], fileName, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Diário de glicemia (NIVELO)" });
        nudgeHealthRecord();
      } else {
        doc.save(fileName);
        toast("Este aparelho não compartilha arquivos direto", {
          description: "Baixamos o PDF para você enviar por e-mail ou mensagem.",
        });
      }
    } catch (error) {
      // Cancelar a folha de compartilhamento não é erro.
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast.error("Não foi possível compartilhar o PDF. Tente de novo.");
      }
    } finally {
      setBusy(false);
    }
  }

  const empty = measurements.length === 0;

  return (
    <section className="rounded-[1.5rem] bg-[#e6f0e4] p-5 dark:bg-[#15291f]">
      <h2 className="text-lg font-bold">Levar para a consulta</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        PDF com a tabela no formato do diário de papel e sua ficha de saúde. Período: últimos{" "}
        {range} dias.
      </p>
      <button
        type="button"
        onClick={() => void download()}
        disabled={busy || empty}
        className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#1f5f3a] px-5 text-base font-semibold text-white transition active:scale-[0.98] disabled:opacity-60"
      >
        <Download className="h-5 w-5" />
        Gerar PDF
      </button>
      <button
        type="button"
        onClick={() => void share()}
        disabled={busy || empty}
        className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[#1f5f3a]/40 bg-white/60 px-5 text-sm font-semibold text-[#1f5f3a] transition active:scale-[0.98] disabled:opacity-60 dark:bg-transparent dark:text-[#8fd6a5]"
      >
        <Send className="h-4 w-4" />
        Enviar para minha equipe
      </button>
    </section>
  );
}
