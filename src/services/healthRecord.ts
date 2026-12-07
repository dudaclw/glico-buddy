// Ficha de saúde (anamnese) e regra do convite do 2º dia.
// Sem imports "@/" para o teste rodar direto no node (scripts/check-health-record.ts).

export const TREATMENT_LABELS = {
  none: "Sem insulina",
  basal: "Insulina basal",
  basal_bolus: "Basal + rápida",
  pump: "Bomba de insulina",
} as const;
export type Treatment = keyof typeof TREATMENT_LABELS;

export const HEALTH_BLOCKS = ["diagnosis", "treatment", "exams", "hypo", "conditions"] as const;
export type HealthBlock = (typeof HEALTH_BLOCKS)[number];

export const OTHER_MED_LABELS = {
  metformina: "Metformina",
  isglt2: "iSGLT2 (dapagliflozina, empagliflozina…)",
  glp1: "GLP-1 (semaglutida, liraglutida…)",
  sulfonilureia: "Sulfonilureia (gliclazida, glibenclamida…)",
  outro: "Outro",
} as const;
export type OtherMed = keyof typeof OTHER_MED_LABELS;

export const CONDITION_LABELS = {
  hipertensao: "Hipertensão",
  colesterol: "Colesterol alto",
  rins: "Problema nos rins",
  retinopatia: "Problema nos olhos (retinopatia)",
  neuropatia: "Problema nos nervos (neuropatia)",
  coracao: "Doença do coração",
  tireoide: "Tireoide",
  gestacao: "Gestação atual",
} as const;
export type Condition = keyof typeof CONDITION_LABELS;

export const CGM_LABELS = {
  none: "Não",
  libre: "FreeStyle Libre",
  dexcom: "Dexcom",
  other: "Outro",
} as const;
export type Cgm = keyof typeof CGM_LABELS;

export const HYPO_COUNT_LABELS = {
  none: "Nenhuma",
  "1-3": "1 a 3 vezes",
  "4-10": "4 a 10 vezes",
  "10+": "Mais de 10 vezes",
} as const;
export type HypoCount = keyof typeof HYPO_COUNT_LABELS;

export const HYPO_SYMPTOMS_LABELS = { yes: "Sim", sometimes: "Às vezes", no: "Não" } as const;
export type HypoSymptoms = keyof typeof HYPO_SYMPTOMS_LABELS;

export type HealthRecord = {
  diagnosisYear?: number;
  doctorName?: string;
  insulins?: string;
  otherMeds?: OtherMed[];
  otherMedsNote?: string;
  cgm?: Cgm;
  hba1c?: number;
  hba1cMonth?: string; // YYYY-MM
  weightKg?: number;
  heightCm?: number;
  hypoCount3m?: HypoCount;
  severeHypo?: boolean;
  hypoSymptoms?: HypoSymptoms;
  conditions?: Condition[];
  conditionsNote?: string;
  seenBlocks: HealthBlock[];
  updatedAt?: string;
};

export type HealthPrompt = { dismissals: number; lastShown?: string };

export const HEALTH_LIMITS = {
  hba1c: [3, 20],
  weightKg: [20, 400],
  heightCm: [50, 250],
} as const;

const TEXT_MAX = 200;
const PROMPT_MAX_DISMISSALS = 3;

function num(value: unknown, [min, max]: readonly [number, number]) {
  const n = typeof value === "number" ? value : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
}

function text(value: unknown) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().slice(0, TEXT_MAX);
  return trimmed || undefined;
}

function oneOf<T extends string>(value: unknown, labels: Record<T, string>) {
  return typeof value === "string" && value in labels ? (value as T) : undefined;
}

function listOf<T extends string>(value: unknown, labels: Record<T, string>) {
  if (!Array.isArray(value)) return undefined;
  const items = [...new Set(value.filter((item): item is T => oneOf(item, labels) !== undefined))];
  return items.length ? items : undefined;
}

export function normalizeHealthRecord(value: unknown, now = new Date()): HealthRecord {
  const item = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const year = typeof item.diagnosisYear === "number" ? item.diagnosisYear : NaN;
  const month =
    typeof item.hba1cMonth === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(item.hba1cMonth);
  const blocks = Array.isArray(item.seenBlocks)
    ? [
        ...new Set(
          item.seenBlocks.filter((b): b is HealthBlock => HEALTH_BLOCKS.includes(b as HealthBlock)),
        ),
      ]
    : [];
  const record: HealthRecord = {
    diagnosisYear:
      Number.isInteger(year) && year >= 1900 && year <= now.getFullYear() ? year : undefined,
    doctorName: text(item.doctorName),
    insulins: text(item.insulins),
    otherMeds: listOf(item.otherMeds, OTHER_MED_LABELS),
    otherMedsNote: text(item.otherMedsNote),
    cgm: oneOf(item.cgm, CGM_LABELS),
    hba1c: num(item.hba1c, HEALTH_LIMITS.hba1c),
    hba1cMonth: month ? (item.hba1cMonth as string) : undefined,
    weightKg: num(item.weightKg, HEALTH_LIMITS.weightKg),
    heightCm: num(item.heightCm, HEALTH_LIMITS.heightCm),
    hypoCount3m: oneOf(item.hypoCount3m, HYPO_COUNT_LABELS),
    severeHypo: typeof item.severeHypo === "boolean" ? item.severeHypo : undefined,
    hypoSymptoms: oneOf(item.hypoSymptoms, HYPO_SYMPTOMS_LABELS),
    conditions: listOf(item.conditions, CONDITION_LABELS),
    conditionsNote: text(item.conditionsNote),
    seenBlocks: blocks,
    updatedAt:
      typeof item.updatedAt === "string" && !Number.isNaN(Date.parse(item.updatedAt))
        ? item.updatedAt
        : undefined,
  };
  // Sem chaves undefined, para comparar e serializar limpo.
  return Object.fromEntries(
    Object.entries(record).filter(([, v]) => v !== undefined),
  ) as HealthRecord;
}

/** Tem algum dado além dos blocos vistos? */
export function hasHealthData(record: HealthRecord) {
  return Object.keys(record).some((key) => key !== "seenBlocks" && key !== "updatedAt");
}

export function isHealthRecordComplete(record: HealthRecord) {
  return HEALTH_BLOCKS.every((block) => record.seenBlocks.includes(block));
}

/** Idade em anos completos a partir de "YYYY-MM-DD"; undefined se não houver data. */
export function ageInYears(birthDate: string | undefined, now = new Date()) {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return undefined;
  const [year, month, day] = birthDate.split("-").map(Number);
  let age = now.getFullYear() - year;
  const beforeBirthday =
    now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day);
  if (beforeBirthday) age -= 1;
  return age >= 0 ? age : undefined;
}

export function localDateKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** O convite da ficha só aparece depois deste número de dias com registro. */
export const HEALTH_PROMPT_MIN_DAYS = 3;

export function shouldShowHealthPrompt(args: {
  onboardedAt?: string;
  record: HealthRecord;
  prompt: HealthPrompt;
  today: string;
  /** Dias diferentes com pelo menos um registro. */
  daysWithRecords: number;
}): "fullscreen" | "card" | "none" {
  const { onboardedAt, record, prompt, today, daysWithRecords } = args;
  if (!onboardedAt || Number.isNaN(Date.parse(onboardedAt))) return "none";
  if (isHealthRecordComplete(record)) return "none";
  // Só depois que o hábito pegou: 3 dias com registro (spec de onboarding e ativação).
  if (daysWithRecords < HEALTH_PROMPT_MIN_DAYS) return "none";
  if (prompt.dismissals >= PROMPT_MAX_DISMISSALS || prompt.lastShown === today) return "card";
  return "fullscreen";
}

const decimal = (value: number) =>
  value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function healthRecordPdfLines(record: HealthRecord): string[] {
  const lines: string[] = [];
  if (record.diagnosisYear) lines.push(`Diagnóstico: ${record.diagnosisYear}`);
  if (record.doctorName) lines.push(`Médico(a): ${record.doctorName}`);
  if (record.insulins) lines.push(`Insulinas: ${record.insulins}`);
  if (record.otherMeds?.length || record.otherMedsNote) {
    const meds: string[] = (record.otherMeds ?? [])
      .filter((med) => med !== "outro")
      .map((med) => OTHER_MED_LABELS[med].split(" (")[0]);
    if (record.otherMedsNote) meds.push(record.otherMedsNote);
    if (meds.length) lines.push(`Outros remédios: ${meds.join(", ")}`);
  }
  if (record.cgm) lines.push(`Sensor contínuo: ${CGM_LABELS[record.cgm]}`);
  if (record.hba1c) {
    const when = record.hba1cMonth
      ? ` (${record.hba1cMonth.slice(5)}/${record.hba1cMonth.slice(0, 4)})`
      : "";
    lines.push(`HbA1c: ${decimal(record.hba1c)}%${when}`);
  }
  if (record.weightKg) lines.push(`Peso: ${decimal(record.weightKg)} kg`);
  if (record.heightCm) lines.push(`Altura: ${record.heightCm} cm`);
  if (record.weightKg && record.heightCm) {
    const meters = record.heightCm / 100;
    lines.push(`IMC: ${decimal(record.weightKg / (meters * meters))}`);
  }
  if (record.hypoCount3m)
    lines.push(`Hipos (<70) nos últimos 3 meses: ${HYPO_COUNT_LABELS[record.hypoCount3m]}`);
  if (record.severeHypo !== undefined)
    lines.push(`Já teve hipo grave: ${record.severeHypo ? "Sim" : "Não"}`);
  if (record.hypoSymptoms)
    lines.push(`Percebe sintomas de hipo: ${HYPO_SYMPTOMS_LABELS[record.hypoSymptoms]}`);
  if (record.conditions?.length || record.conditionsNote) {
    const items: string[] = (record.conditions ?? []).map((c) => CONDITION_LABELS[c]);
    if (record.conditionsNote) items.push(record.conditionsNote);
    lines.push(`Outras condições: ${items.join(", ")}`);
  }
  return lines;
}
