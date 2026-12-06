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
import { markFirstPdf } from "@/services/milestones";

export const Route = createFileRoute("/app/reports")({
  component: Reports,
});

const RANGES = [7, 30, 90] as const;
type RangeDays = (typeof RANGES)[number];

// Cores com claridades diferentes, para dar para distinguir sem depender só do matiz.
const LOW = "#8A2E0B";
const IN = "#2E9A5B";
const HIGH = "#E39A3B";
const DOT = "var(--primary)";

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
    <div className="space-y-4 pb-2">
      <header className="flex flex-col gap-1">
        <h1 className="text-[28px] font-extrabold">Relatórios</h1>
        <p className="text-sm text-muted-foreground">
          {shortDate(from)} – {shortDate(new Date())} · {list.length} mediç
          {list.length === 1 ? "ão" : "ões"}
        </p>
      </header>

      <div
        className="grid grid-cols-3 gap-1 rounded-[14px] bg-border p-1"
        role="radiogroup"
        aria-label="Período"
      >
        {RANGES.map((days) => (
          <button
            key={days}
            type="button"
            role="radio"
            aria-checked={range === days}
            onClick={() => setRange(days)}
            className={cn(
              "min-h-11 rounded-[11px] text-sm transition",
              range === days
                ? "bg-card font-bold text-foreground shadow-[0_1px_3px_rgba(18,32,63,0.12)]"
                : "font-semibold text-muted-foreground",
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
    <CozyCard className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-muted-foreground">
        Tempo na meta ({min}–{max})
      </p>
      <p className="flex items-baseline gap-1.5">
        <span className="tabular text-[40px] font-extrabold leading-none tracking-[-0.02em]">
          {inRange}%
        </span>
        <span className="text-[15px] font-semibold text-muted-foreground">das medições</span>
      </p>
      <div
        className="flex h-3.5 gap-0.5 overflow-hidden rounded-full"
        role="img"
        aria-label={parts.map((part) => `${part.value}% ${part.label.toLowerCase()}`).join(", ")}
      >
        {parts.map(
          (part) =>
            part.value > 0 && (
              <div key={part.label} style={{ width: `${part.value}%`, background: part.color }} />
            ),
        )}
      </div>
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-[13px]">
        {parts.map((part) => (
          <span key={part.label} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: part.color }} />
            <span className="text-muted-foreground">{part.label}</span>
            <strong className="tabular text-foreground">{part.value}%</strong>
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

  // Linha ligando as medições em ordem de data e hora, para mostrar a evolução.
  const trendLine = list
    .slice()
    .sort((a, b) => `${a.date}${a.time ?? ""}`.localeCompare(`${b.date}${b.time ?? ""}`))
    .map((item) => `${x(item).toFixed(1)},${y(item.glucoseValue).toFixed(1)}`)
    .join(" ");

  const tickEvery = range === 7 ? 1 : range === 30 ? 6 : 15;
  const ticks = Array.from({ length: range }, (_, index) => index).filter(
    (index) => (range - 1 - index) % tickEvery === 0,
  );

  return (
    <CozyCard className="px-3.5 pb-3.5">
      <h2 className="px-1 text-[17px] font-bold">Medições do período</h2>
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
          className="fill-[#E6F1EA] dark:fill-[#15291f]"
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
              className={cn(
                "text-[11px]",
                value === yMax
                  ? "fill-muted-foreground"
                  : "fill-[#1F6B40] font-bold dark:fill-[#8fd6a5]",
              )}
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
                "text-[11px] capitalize",
                isToday ? "fill-foreground font-bold" : "fill-muted-foreground",
              )}
            >
              {label}
            </text>
          );
        })}
        {list.length > 1 && (
          <polyline
            points={trendLine}
            fill="none"
            stroke={DOT}
            strokeWidth={2}
            strokeOpacity={0.45}
            strokeLinejoin="round"
            strokeLinecap="round"
            aria-hidden
          />
        )}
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
                  r={active ? 6 : 5}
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

      <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1 px-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <svg width="10" height="10" aria-hidden>
            <circle cx="5" cy="5" r="5" fill={DOT} />
          </svg>
          Na meta
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="12" height="10" aria-hidden>
            <path d="M6 0l6 10H0z" fill={HIGH} />
          </svg>
          Acima
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="12" height="10" aria-hidden>
            <path d="M6 10l6-10H0z" fill={LOW} />
          </svg>
          Abaixo
        </span>
      </div>
      <p className="mt-2 min-h-5 px-1 text-sm text-muted-foreground" aria-live="polite">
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
      <section className="flex flex-col gap-2 rounded-[22px] bg-success p-[18px] text-success-foreground">
        <p className="text-[13px] font-bold">{title}</p>
        <p className="text-base font-bold leading-snug">
          Nenhum momento do dia ficou fora da meta com frequência.
        </p>
      </section>
    );
  }

  const pick = low ?? high!;
  const count = low ? pick.below : pick.above;
  const where = pick.label === "Jejum" ? "Em jejum" : pick.label;

  return (
    <section className="flex flex-col gap-2 rounded-[22px] bg-[#FFF4E5] p-[18px] dark:bg-[#2b1d10]">
      <p className="text-[13px] font-bold text-[#8A4A06] dark:text-[#f2b27a]">{title}</p>
      <p className="text-base font-bold leading-snug">
        {where}, {count} de {pick.count} medições ficaram {low ? "abaixo" : "acima"} da meta.
      </p>
      <p className="text-sm leading-relaxed text-[#5B4A36] dark:text-muted-foreground">
        Pode ser um bom assunto para a próxima consulta.
      </p>
    </section>
  );
}

function MomentAverages({ list, min, max }: { list: Measurement[]; min: number; max: number }) {
  const stats = momentStats(list, min, max);
  return (
    <CozyCard className="flex flex-col gap-3.5">
      <h2 className="text-[17px] font-bold">Média por momento</h2>
      <div className="grid gap-2.5">
        {stats.map((s) => {
          const value = s.average ?? 0;
          const color = value > max ? HIGH : value < min ? LOW : DOT;
          return (
            <div key={s.label} className="grid grid-cols-[7.5rem_1fr_2.75rem] items-center gap-3">
              <span className="text-sm text-muted-foreground">{s.label}</span>
              <span className="h-2.5 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${Math.min(100, (value / 300) * 100)}%`, background: color }}
                />
              </span>
              <span className="tabular text-right text-sm font-bold">{value}</span>
            </div>
          );
        })}
      </div>
      <p className="text-[13px] text-muted-foreground">Valores em mg/dL</p>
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
        <CozyCard key={item.label} className="flex flex-col gap-1 rounded-[18px] p-3.5">
          <p className="text-[13px] font-semibold text-muted-foreground">{item.label}</p>
          <p className="tabular text-2xl font-bold">{item.value}</p>
          <p className="truncate text-xs text-muted-foreground">{item.helper}</p>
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
    const pdf = await buildGlucoseDiaryPdf(sorted, startDate, endDate, profile);
    // Item "Gerar o primeiro relatório em PDF" dos Primeiros passos.
    markFirstPdf();
    return pdf;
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
    <section className="flex flex-col gap-3 rounded-[22px] bg-[#E6F1EA] p-[18px] dark:bg-[#15291f]">
      <div className="flex flex-col gap-1">
        <h2 className="text-[17px] font-bold">Levar para a consulta</h2>
        <p className="text-sm leading-relaxed text-[#2F4A3A] dark:text-muted-foreground">
          PDF com a tabela no formato do diário de papel e sua ficha de saúde. Período: últimos{" "}
          {range} dias.
        </p>
      </div>
      <button
        type="button"
        onClick={() => void download()}
        disabled={busy || empty}
        className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#1F5C38] px-5 text-base font-bold text-white transition active:scale-[0.98] disabled:opacity-60"
      >
        <Download className="h-5 w-5" />
        Gerar PDF
      </button>
      <button
        type="button"
        onClick={() => void share()}
        disabled={busy || empty}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[14px] border border-[#9CC3A9] bg-transparent px-5 text-[15px] font-bold text-[#1F5C38] transition active:scale-[0.98] disabled:opacity-60 dark:text-[#8fd6a5]"
      >
        <Send className="h-4 w-4" />
        Enviar para minha equipe
      </button>
    </section>
  );
}
