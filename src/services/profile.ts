import { TARGET_MAX, TARGET_MIN } from "@/types/measurement";
import {
  ageInYears,
  normalizeHealthRecord,
  TREATMENT_LABELS,
  type HealthPrompt,
  type HealthRecord,
  type Treatment,
} from "@/services/healthRecord";

export const PROFILE_STORAGE_KEY = "glicotrack_profile";
export const PROFILE_CHANGED_EVENT = "glicotrack_profile_changed";
// Perfis de cuidado (a criança, ou o próprio adulto) e qual está aberto.
export const CARE_PROFILES_STORAGE_KEY = "glicotrack_care_profiles";
// Versão do texto de consentimento parental gravada junto com o aceite.
export const PARENTAL_CONSENT_VERSION = "2026-12";
// LGPD: criança é quem tem até 12 anos incompletos (art. 14).
export const CHILD_AGE_LIMIT = 12;

export const DIABETES_TYPES = ["Tipo 1", "Tipo 2", "Gestacional", "LADA", "Outro"] as const;
export type DiabetesType = (typeof DIABETES_TYPES)[number];

// Quem usa o app: a própria pessoa com diabetes ou alguém que cuida dela (mãe, pai, cuidador).
export const CARE_FOR_LABELS = {
  self: "Para mim",
  other: "Para alguém que eu cuido",
} as const;
export type CareFor = keyof typeof CARE_FOR_LABELS;

export type CareProfileKind = "child" | "self";
export type Article = "a" | "o";

/** A pessoa cujas glicemias são registradas: uma criança ou o próprio adulto. */
export type CareProfile = {
  id: string;
  kind: CareProfileKind;
  name: string;
  article?: Article;
  birthDate?: string;
  diabetesType: DiabetesType;
  treatment?: Treatment;
  targetMin: number;
  targetMax: number;
  healthRecord: HealthRecord;
  healthPrompt: HealthPrompt;
  parentalConsentAt?: string;
  parentalConsentName?: string;
  parentalConsentVersion?: string;
  createdAt: string;
};

export type CareProfilesState = { activeId?: string; profiles: CareProfile[] };

/**
 * Visão que as telas usam: dados da conta + dados do perfil de cuidado ativo.
 * `name`, metas, tipo, nascimento, tratamento e ficha são do perfil ativo.
 */
export type UserProfile = {
  name: string;
  /** Nome de quem usa o app (o responsável). No adulto autônomo, igual a `name`. */
  caregiverName: string;
  article?: Article;
  activeProfileId?: string;
  /** Tipo do perfil aberto. Define o tema e o tom dos textos (Regras de produto). */
  kind?: CareProfileKind;
  parentalConsentAt?: string;
  parentalConsentName?: string;
  parentalConsentVersion?: string;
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
  caregiverName: "",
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
    caregiverName: typeof item.caregiverName === "string" ? item.caregiverName.slice(0, 60) : "",
    article: item.article === "a" || item.article === "o" ? item.article : undefined,
    activeProfileId: typeof item.activeProfileId === "string" ? item.activeProfileId : undefined,
    kind: item.kind === "child" || item.kind === "self" ? item.kind : undefined,
    parentalConsentAt: isoDate(item.parentalConsentAt),
    parentalConsentName:
      typeof item.parentalConsentName === "string" ? item.parentalConsentName : undefined,
    parentalConsentVersion:
      typeof item.parentalConsentVersion === "string" ? item.parentalConsentVersion : undefined,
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

function readAccount(): UserProfile {
  if (!canUseStorage()) return { ...DEFAULT_PROFILE };
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    return raw ? normalizeProfile(JSON.parse(raw)) : { ...DEFAULT_PROFILE };
  } catch {
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    return { ...DEFAULT_PROFILE };
  }
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function kindFor(careFor: CareFor | undefined): CareProfileKind {
  return careFor === "other" ? "child" : "self";
}

/** Campos do perfil ativo dentro da visão `UserProfile`. */
function subjectFields(profile: UserProfile) {
  return {
    name: profile.name,
    article: profile.article,
    birthDate: profile.birthDate,
    diabetesType: profile.diabetesType,
    treatment: profile.treatment,
    targetMin: profile.targetMin,
    targetMax: profile.targetMax,
    healthRecord: profile.healthRecord,
    healthPrompt: profile.healthPrompt,
    parentalConsentAt: profile.parentalConsentAt,
    parentalConsentName: profile.parentalConsentName,
    parentalConsentVersion: profile.parentalConsentVersion,
  };
}

export function normalizeCareProfile(value: unknown): CareProfile | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== "string" || !item.id) return null;
  // Reaproveita as mesmas regras de validação da visão de perfil.
  const view = normalizeProfile(item);
  return {
    id: item.id,
    kind: item.kind === "child" ? "child" : "self",
    ...subjectFields(view),
    createdAt: isoDate(item.createdAt) ?? new Date().toISOString(),
  };
}

function readCareState(): CareProfilesState {
  if (!canUseStorage()) return { profiles: [] };
  try {
    const raw = window.localStorage.getItem(CARE_PROFILES_STORAGE_KEY);
    if (!raw) return { profiles: [] };
    const value = JSON.parse(raw) as Record<string, unknown>;
    const profiles = Array.isArray(value.profiles)
      ? value.profiles.map(normalizeCareProfile).filter((p): p is CareProfile => Boolean(p))
      : [];
    const activeId = typeof value.activeId === "string" ? value.activeId : undefined;
    return { activeId, profiles };
  } catch {
    return { profiles: [] };
  }
}

function writeCareState(state: CareProfilesState) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(CARE_PROFILES_STORAGE_KEY, JSON.stringify(state));
}

/**
 * Perfis de cuidado do aparelho. Na primeira leitura depois da atualização, cria o perfil
 * a partir dos dados que antes ficavam só na conta, para ninguém perder nada.
 */
export function getCareProfilesState(): CareProfilesState {
  const state = readCareState();
  if (state.profiles.length > 0 || !canUseStorage()) return state;
  const account = readAccount();
  const kind = kindFor(account.careFor);
  const migrated: CareProfile = {
    id: newId(),
    kind,
    ...subjectFields(account),
    // Cuidador que já usava o app: o aceite antigo fica marcado como legado.
    parentalConsentAt:
      kind === "child" ? (account.parentalConsentAt ?? account.consentAt) : undefined,
    parentalConsentVersion:
      kind === "child" ? (account.parentalConsentVersion ?? "legado") : undefined,
    createdAt: new Date().toISOString(),
  };
  const next = { activeId: migrated.id, profiles: [migrated] };
  writeCareState(next);
  return next;
}

/** Troca o estado inteiro (usado pela sincronização ao baixar da nuvem). */
export function replaceCareProfilesState(state: CareProfilesState) {
  writeCareState(state);
}

export function activeCareProfile(state = getCareProfilesState()): CareProfile | undefined {
  return state.profiles.find((p) => p.id === state.activeId) ?? state.profiles[0];
}

export function setActiveCareProfile(id: string) {
  const state = getCareProfilesState();
  if (!state.profiles.some((p) => p.id === id)) return;
  writeCareState({ ...state, activeId: id });
  notifyProfileChanged();
}

/** Cria um perfil (ex.: um irmão) e já deixa ele aberto. */
export function addCareProfile(input: Omit<CareProfile, "id" | "createdAt">) {
  const state = getCareProfilesState();
  const profile: CareProfile = { ...input, id: newId(), createdAt: new Date().toISOString() };
  writeCareState({ activeId: profile.id, profiles: [...state.profiles, profile] });
  notifyProfileChanged();
  return profile;
}

/**
 * Visão do cuidador: o perfil aberto é de uma criança. É a regra única para o tema
 * (Acolhedor x Padrão) e para o tom dos textos, para os dois nunca se desencontrarem.
 */
export function isCaregiverView(profile: Pick<UserProfile, "kind">) {
  return profile.kind === "child";
}

export function isUnderChildAge(birthDate: string | undefined) {
  const age = ageInYears(birthDate);
  return age !== undefined && age < CHILD_AGE_LIMIT;
}

export function getUserProfile(): UserProfile {
  const account = readAccount();
  if (!canUseStorage()) return account;
  const active = activeCareProfile();
  if (!active) return account;
  const { id, createdAt: _createdAt, ...subject } = active;
  return { ...account, ...subject, activeProfileId: id };
}

export function saveUserProfile(profile: UserProfile) {
  if (!canUseStorage()) return;
  const normalized = normalizeProfile(profile);
  window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(normalized));

  const state = getCareProfilesState();
  const active = activeCareProfile(state);
  if (active) {
    const updated: CareProfile = {
      ...active,
      ...subjectFields(normalized),
      kind: normalized.kind ?? kindFor(normalized.careFor),
    };
    writeCareState({
      activeId: active.id,
      profiles: state.profiles.map((p) => (p.id === active.id ? updated : p)),
    });
  }
  notifyProfileChanged();
}
