import { TARGET_MAX, TARGET_MIN } from "@/types/measurement";

export const PROFILE_STORAGE_KEY = "glicotrack_profile";
export const PROFILE_CHANGED_EVENT = "glicotrack_profile_changed";

export const DIABETES_TYPES = ["Tipo 1", "Tipo 2", "Gestacional", "LADA", "Outro"] as const;
export type DiabetesType = (typeof DIABETES_TYPES)[number];

export type UserProfile = {
  name: string;
  farmName: string;
  diabetesType: DiabetesType;
  targetMin: number;
  targetMax: number;
  reminders: boolean;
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
    targetMin: targetsOk ? targetMin : DEFAULT_PROFILE.targetMin,
    targetMax: targetsOk ? targetMax : DEFAULT_PROFILE.targetMax,
    reminders: typeof item.reminders === "boolean" ? item.reminders : DEFAULT_PROFILE.reminders,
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
