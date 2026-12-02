import { TARGET_MAX, TARGET_MIN } from "@/types/measurement";
import {
  normalizeHealthRecord,
  TREATMENT_LABELS,
  type HealthPrompt,
  type HealthRecord,
  type Treatment,
} from "@/services/healthRecord";

export const PROFILE_STORAGE_KEY = "glicotrack_profile";
export const PROFILE_CHANGED_EVENT = "glicotrack_profile_changed";

export const DIABETES_TYPES = ["Tipo 1", "Tipo 2", "Gestacional", "LADA", "Outro"] as const;
export type DiabetesType = (typeof DIABETES_TYPES)[number];

// Quem usa o app: a própria pessoa com diabetes ou alguém que cuida dela (mãe, pai, cuidador).
export const CARE_FOR_LABELS = {
  self: "Para mim",
  other: "Para alguém que eu cuido",
} as const;
export type CareFor = keyof typeof CARE_FOR_LABELS;

export type UserProfile = {
  name: string;
  farmName: string;
  diabetesType: DiabetesType;
  careFor?: CareFor;
  targetMin: number;
  targetMax: number;
  reminders: boolean;
  birthDate?: string; // YYYY-MM-DD
  treatment?: Treatment;
  consentAt?: string;
  onboardedAt?: string;
  healthRecord: HealthRecord;
  healthPrompt: HealthPrompt;
};

export const DEFAULT_FARM_NAME = "Minha Fazenda";

// Limites aceitos para as metas pessoais, em mg/dL.
export const TARGET_LIMIT_MIN = 50;
export const TARGET_LIMIT_MAX = 300;

export const DEFAULT_PROFILE: UserProfile = {
  name: "",
  farmName: DEFAULT_FARM_NAME,
  diabetesType: "Tipo 1",
  targetMin: TARGET_MIN,
  targetMax: TARGET_MAX,
  reminders: true,
  healthRecord: { seenBlocks: [] },
  healthPrompt: { dismissals: 0 },
};

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function notifyProfileChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PROFILE_CHANGED_EVENT));
  }
}

function toTarget(value: unknown) {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(number)) return null;
  if (number < TARGET_LIMIT_MIN || number > TARGET_LIMIT_MAX) return null;
  return number;
}

export function areValidTargets(min: number, max: number) {
  return toTarget(min) !== null && toTarget(max) !== null && min < max;
}

function isoDate(value: unknown) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : undefined;
}

function birthDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime()) || date > new Date() || date.getFullYear() < 1900)
    return undefined;
  return value;
}

function healthPrompt(value: unknown): HealthPrompt {
  const item = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const dismissals =
    Number.isInteger(item.dismissals) && (item.dismissals as number) >= 0
      ? Math.min(item.dismissals as number, 99)
      : 0;
  const lastShown =
    typeof item.lastShown === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.lastShown)
      ? item.lastShown
      : undefined;
  return lastShown ? { dismissals, lastShown } : { dismissals };
}

function normalizeProfile(value: unknown): UserProfile {
  if (!value || typeof value !== "object") return { ...DEFAULT_PROFILE };

  const item = value as Record<string, unknown>;
  // Sem trim aqui: o perfil é salvo a cada tecla e o trim apagaria o espaço entre palavras.
  const farmName = typeof item.farmName === "string" ? item.farmName.slice(0, 60) : "";
  const name = typeof item.name === "string" ? item.name.slice(0, 60) : "";
  const diabetesType = DIABETES_TYPES.includes(item.diabetesType as DiabetesType)
    ? (item.diabetesType as DiabetesType)
    : DEFAULT_PROFILE.diabetesType;
  const targetMin = toTarget(item.targetMin);
  const targetMax = toTarget(item.targetMax);
  const targetsOk = targetMin !== null && targetMax !== null && targetMin < targetMax;

  return {
    name,
    farmName: farmName.trim() ? farmName : DEFAULT_FARM_NAME,
    diabetesType,
    careFor: item.careFor === "self" || item.careFor === "other" ? item.careFor : undefined,
    targetMin: targetsOk ? targetMin : DEFAULT_PROFILE.targetMin,
    targetMax: targetsOk ? targetMax : DEFAULT_PROFILE.targetMax,
    reminders: typeof item.reminders === "boolean" ? item.reminders : DEFAULT_PROFILE.reminders,
    birthDate: birthDate(item.birthDate),
    treatment:
      typeof item.treatment === "string" && item.treatment in TREATMENT_LABELS
        ? (item.treatment as Treatment)
        : undefined,
    consentAt: isoDate(item.consentAt),
    onboardedAt: isoDate(item.onboardedAt),
    healthRecord: normalizeHealthRecord(item.healthRecord),
    healthPrompt: healthPrompt(item.healthPrompt),
  };
}

export function getUserProfile(): UserProfile {
  if (!canUseStorage()) return { ...DEFAULT_PROFILE };

  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };

    return normalizeProfile(JSON.parse(raw));
  } catch {
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    return { ...DEFAULT_PROFILE };
  }
}

export function saveUserProfile(profile: UserProfile) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(normalizeProfile(profile)));
  notifyProfileChanged();
}
