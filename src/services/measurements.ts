import {
  isValidGlucose,
  type Measurement,
  type MeasurementInput,
  type PeriodId,
} from "@/types/measurement";
import { activeCareProfile, getCareProfilesState, getUserProfile } from "@/services/profile";
import { claimGlucoseRecordReward } from "@/services/rewards";

export const STORAGE_KEY = "glicotrack_measurements";
export const MEASUREMENTS_CHANGED_EVENT = "glicotrack_measurements_changed";

export type MeasurementCreateResult = {
  measurement: Measurement;
  rewardAmount: number;
  counted: boolean;
};

const periodIds: PeriodId[] = [
  "jejum",
  "cafe_manha",
  "antes_cafe",
  "depois_cafe",
  "antes_almoco",
  "depois_almoco",
  "cafe_tarde",
  "antes_jantar",
  "depois_jantar",
  "antes_dormir",
  "madrugada",
  "outro",
];

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function isPeriodId(value: unknown): value is PeriodId {
  return typeof value === "string" && periodIds.includes(value as PeriodId);
}

function isDateKey(value: unknown) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isTimeKey(value: unknown) {
  return (
    value === undefined ||
    value === "" ||
    (typeof value === "string" && /^\d{2}:\d{2}$/.test(value))
  );
}

function normalizeMeasurement(value: unknown): Measurement | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  const glucoseValue = Number(item.glucoseValue ?? item.glucose);
  const insulinUnits =
    item.insulinUnits === undefined || item.insulinUnits === ""
      ? undefined
      : Number(item.insulinUnits);
  const createdAt = typeof item.createdAt === "string" ? item.createdAt : "";
  const createdAtDate = createdAt ? createdAt.slice(0, 10) : "";
  const createdAtTime = createdAt ? createdAt.slice(11, 16) : "";
  const date = isDateKey(item.date) ? String(item.date) : createdAtDate;
  const time = item.time || createdAtTime;

  if (
    typeof item.id !== "string" ||
    !isDateKey(date) ||
    !isTimeKey(time) ||
    !isPeriodId(item.period) ||
    !Number.isFinite(glucoseValue) ||
    glucoseValue <= 0 ||
    (insulinUnits !== undefined && (!Number.isFinite(insulinUnits) || insulinUnits < 0)) ||
    !createdAt
  ) {
    return null;
  }

  return {
    id: String(item.id),
    date,
    time: time ? String(time) : undefined,
    period: item.period,
    glucose: glucoseValue,
    glucoseValue,
    insulinUnits,
    notes: typeof item.notes === "string" && item.notes.trim() ? item.notes : undefined,
    rewardGranted: item.rewardGranted === true,
    createdAt,
    updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : undefined,
    profileId: typeof item.profileId === "string" ? item.profileId : undefined,
    recordedBy:
      typeof item.recordedBy === "string" && item.recordedBy.trim() ? item.recordedBy : undefined,
  };
}

/**
 * Perfil de uma medição. As antigas, de antes dos perfis, pertencem ao primeiro perfil criado.
 */
export function measurementProfileId(item: Measurement, state = getCareProfilesState()) {
  return item.profileId ?? state.profiles[0]?.id;
}

/** Medições do perfil aberto agora. */
export function getActiveProfileMeasurements(all = getMeasurements()) {
  const state = getCareProfilesState();
  const active = activeCareProfile(state);
  if (!active) return all;
  return all.filter((item) => measurementProfileId(item, state) === active.id);
}

function normalizeImportItem(value: unknown): MeasurementInput | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  const glucoseValue = Number(item.glucoseValue ?? item.glucose);
  const insulinUnits =
    item.insulinUnits === undefined || item.insulinUnits === ""
      ? undefined
      : Number(item.insulinUnits);

  if (
    !isDateKey(item.date) ||
    !isTimeKey(item.time) ||
    !isPeriodId(item.period) ||
    !isValidGlucose(glucoseValue) ||
    (insulinUnits !== undefined && (!Number.isFinite(insulinUnits) || insulinUnits < 0))
  ) {
    return null;
  }

  return {
    date: String(item.date),
    time: item.time ? String(item.time) : undefined,
    period: item.period,
    glucoseValue,
    insulinUnits,
    notes: typeof item.notes === "string" && item.notes.trim() ? item.notes : undefined,
  };
}

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function notifyMeasurementsChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(MEASUREMENTS_CHANGED_EVENT));
  }
}

export function compareMeasurementsDesc(a: Measurement, b: Measurement) {
  return `${b.date}T${b.time || "00:00"}`.localeCompare(`${a.date}T${a.time || "00:00"}`);
}

export function getMeasurements(): Measurement[] {
  if (!canUseStorage()) return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      window.localStorage.removeItem(STORAGE_KEY);
      return [];
    }

    return parsed
      .map(normalizeMeasurement)
      .filter((item): item is Measurement => Boolean(item))
      .sort(compareMeasurementsDesc);
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
    return [];
  }
}

function saveMeasurements(measurements: Measurement[]) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(measurements.sort(compareMeasurementsDesc)),
  );
  notifyMeasurementsChanged();
}

export function createMeasurement(input: MeasurementInput): MeasurementCreateResult {
  const now = new Date().toISOString();
  const measurement: Measurement = {
    ...input,
    id: createId(),
    glucose: input.glucose ?? input.glucoseValue,
    glucoseValue: input.glucoseValue,
    time: input.time || undefined,
    notes: input.notes?.trim() || undefined,
    rewardGranted: false,
    createdAt: now,
    profileId: activeCareProfile()?.id,
    recordedBy: getUserProfile().caregiverName.trim() || undefined,
  };
  const existingMeasurements = getMeasurements();
  const { rewardAmount, counted } = claimGlucoseRecordReward(measurement, existingMeasurements);
  const rewardedMeasurement = {
    ...measurement,
    rewardGranted: rewardAmount > 0,
  };

  saveMeasurements([rewardedMeasurement, ...existingMeasurements]);

  return {
    measurement: rewardedMeasurement,
    rewardAmount,
    counted,
  };
}

export function updateMeasurement(id: string, input: MeasurementInput): Measurement | null {
  const measurements = getMeasurements();
  const existing = measurements.find((item) => item.id === id);
  if (!existing) return null;

  const updated: Measurement = {
    ...existing,
    ...input,
    glucose: input.glucose ?? input.glucoseValue,
    glucoseValue: input.glucoseValue,
    time: input.time || undefined,
    notes: input.notes?.trim() || undefined,
    updatedAt: new Date().toISOString(),
  };

  saveMeasurements(measurements.map((item) => (item.id === id ? updated : item)));
  return updated;
}

export function deleteMeasurement(id: string) {
  saveMeasurements(getMeasurements().filter((item) => item.id !== id));
}

export function clearMeasurements() {
  if (!canUseStorage()) return;
  window.localStorage.removeItem(STORAGE_KEY);
  notifyMeasurementsChanged();
}

export type ImportMeasurementsResult = {
  imported: number;
  duplicates: number;
  invalid: number;
};

// Backfills historical records from a JSON file. Doesn't grant ATP/farm
// progress — those are earned by recording new measurements in the app,
// not by importing old ones.
export function importMeasurements(rawItems: unknown[]): ImportMeasurementsResult {
  const existing = getMeasurements();
  const seen = new Set(
    existing.map((item) => `${item.date}|${item.time ?? ""}|${item.period}|${item.glucoseValue}`),
  );
  const now = new Date().toISOString();
  const imported: Measurement[] = [];
  let duplicates = 0;
  let invalid = 0;

  for (const raw of rawItems) {
    const normalized = normalizeImportItem(raw);
    if (!normalized) {
      invalid += 1;
      continue;
    }

    const key = `${normalized.date}|${normalized.time ?? ""}|${normalized.period}|${normalized.glucoseValue}`;
    if (seen.has(key)) {
      duplicates += 1;
      continue;
    }
    seen.add(key);

    imported.push({
      ...normalized,
      profileId: activeCareProfile()?.id,
      id: createId(),
      glucose: normalized.glucoseValue,
      rewardGranted: true,
      createdAt: now,
    });
  }

  if (imported.length > 0) {
    saveMeasurements([...imported, ...existing]);
  }

  return { imported: imported.length, duplicates, invalid };
}
