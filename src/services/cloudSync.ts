import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import {
  FARM_COLLECTION_CHANGED_EVENT,
  FARM_COLLECTION_STORAGE_KEY,
} from "@/services/farmCollection";
import { FARM_CHANGED_EVENT, FARM_STORAGE_KEY } from "@/services/farm";
import { FARM_INVENTORY_CHANGED_EVENT, FARM_INVENTORY_STORAGE_KEY } from "@/services/farmShop";
import {
  getMeasurements,
  MEASUREMENTS_CHANGED_EVENT,
  STORAGE_KEY as MEASUREMENTS_KEY,
} from "@/services/measurements";
import { hasHealthData } from "@/services/healthRecord";
import {
  fetchAllPages,
  idsToDelete,
  parseSyncedIds,
  serializeSyncedIds,
} from "@/services/syncMeasurements";
import {
  parsePending,
  pushableSections,
  serializePending,
  type Section,
} from "@/services/syncPending";
import { getUserProfile, PROFILE_CHANGED_EVENT, PROFILE_STORAGE_KEY } from "@/services/profile";
import {
  REWARDED_SLOTS_STORAGE_KEY,
  REWARDS_CHANGED_EVENT,
  REWARDS_STORAGE_KEY,
} from "@/services/rewards";
import { STREAK_CHANGED_EVENT, STREAK_STORAGE_KEY } from "@/services/streak";
import { isValidGlucose, type Measurement, type PeriodId } from "@/types/measurement";

// O app continua lendo e gravando no localStorage, que vira um cache local.
// Este módulo espelha esse cache no Supabase: baixa ao entrar e sobe a cada mudança.

const OWNER_KEY = "glicotrack_sync_owner";
const PENDING_KEY = "glicotrack_sync_pending";
// Ids de medições que este aparelho sabe que estão na nuvem. Serve para apagar na nuvem
// só o que foi excluído aqui, e nunca o que outro aparelho criou.
const SYNCED_IDS_KEY = "glicotrack_sync_measurement_ids";
const PUSH_DELAY_MS = 1500;

const GAME_KEYS = [
  REWARDS_STORAGE_KEY,
  REWARDED_SLOTS_STORAGE_KEY,
  STREAK_STORAGE_KEY,
  FARM_STORAGE_KEY,
  FARM_INVENTORY_STORAGE_KEY,
  FARM_COLLECTION_STORAGE_KEY,
];
const GAME_EVENTS = [
  REWARDS_CHANGED_EVENT,
  STREAK_CHANGED_EVENT,
  FARM_CHANGED_EVENT,
  FARM_INVENTORY_CHANGED_EVENT,
  FARM_COLLECTION_CHANGED_EVENT,
];
const ALL_EVENTS = [MEASUREMENTS_CHANGED_EVENT, PROFILE_CHANGED_EVENT, ...GAME_EVENTS];
const LOCAL_DATA_KEYS = [MEASUREMENTS_KEY, PROFILE_STORAGE_KEY, ...GAME_KEYS];

let currentUserId: string | null = null;
let applyingRemote = false;
let pushTimer: ReturnType<typeof setTimeout> | undefined;
let pushing: Promise<void> | null = null;
const dirty = new Set<Section>();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function notifyAll() {
  applyingRemote = true;
  try {
    ALL_EVENTS.forEach((name) => window.dispatchEvent(new Event(name)));
  } finally {
    applyingRemote = false;
  }
}

// ---- conversão entre o formato local e as linhas do banco ----

function toMeasuredAt(item: Measurement) {
  // date/time são horário local; o banco guarda o instante em UTC.
  return new Date(`${item.date}T${item.time || "12:00"}:00`).toISOString();
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function toRow(item: Measurement, userId: string) {
  return {
    id: item.id,
    user_id: userId,
    measured_at: toMeasuredAt(item),
    period: item.period,
    glucose_value: item.glucoseValue,
    insulin_units: item.insulinUnits ?? null,
    notes: item.notes ?? null,
    reward_granted: item.rewardGranted,
    created_at: item.createdAt,
    updated_at: item.updatedAt ?? null,
  };
}

type MeasurementRow = Tables<"measurements">;

function fromRow(row: MeasurementRow): Measurement {
  const at = new Date(row.measured_at);
  return {
    id: row.id,
    date: `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`,
    time: `${pad(at.getHours())}:${pad(at.getMinutes())}`,
    period: row.period as PeriodId,
    glucose: row.glucose_value,
    glucoseValue: row.glucose_value,
    insulinUnits: row.insulin_units ?? undefined,
    notes: row.notes ?? undefined,
    rewardGranted: row.reward_granted,
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? undefined,
  };
}

function sameReading(a: Measurement, b: Measurement) {
  return (
    a.date === b.date &&
    (a.time || "") === (b.time || "") &&
    a.period === b.period &&
    a.glucoseValue === b.glucoseValue
  );
}

// ---- envio ----

async function pushMeasurements(userId: string) {
  // ponytail: sobe todas as medições a cada mudança. Para um diário (centenas a poucos
  // milhares de linhas) é barato; trocar por envio só do que mudou se ficar lento.
  const local = getMeasurements();
  const rows = local
    .filter((item) => isValidGlucose(item.glucoseValue))
    .map((item) => toRow(item, userId));
  const skipped = local.length - rows.length;
  if (skipped)
    console.warn(`[sync] ${skipped} medição(ões) fora de 20–600 mg/dL não foram enviadas.`);

  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from("measurements").upsert(rows.slice(i, i + 500));
    if (error) throw error;
  }

  const synced = parseSyncedIds(localStorage.getItem(SYNCED_IDS_KEY));
  const removed = idsToDelete(
    synced,
    local.map((item) => item.id),
  );
  for (let i = 0; i < removed.length; i += 200) {
    const { error: deleteError } = await supabase
      .from("measurements")
      .delete()
      .in("id", removed.slice(i, i + 200));
    if (deleteError) throw deleteError;
  }
  localStorage.setItem(SYNCED_IDS_KEY, serializeSyncedIds(rows.map((row) => row.id)));
}

async function pushProfile(userId: string) {
  const profile = getUserProfile();
  const { error } = await supabase.from("profiles").upsert({
    id: userId,
    name: profile.name.trim() || null,
    farm_name: profile.farmName.trim(),
    diabetes_type: profile.diabetesType,
    care_for: profile.careFor ?? null,
    target_min: profile.targetMin,
    target_max: profile.targetMax,
    reminders: profile.reminders,
    birth_date: profile.birthDate ?? null,
    treatment: profile.treatment ?? null,
    consent_at: profile.consentAt ?? null,
    onboarded_at: profile.onboardedAt ?? null,
    // Ficha vazia vai como null, para "apagar ficha" limpar também a nuvem.
    health_record:
      hasHealthData(profile.healthRecord) || profile.healthRecord.seenBlocks.length
        ? (profile.healthRecord as unknown as Json)
        : null,
    health_prompt: profile.healthPrompt as unknown as Json,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

async function pushGame(userId: string) {
  const state: Record<string, Json> = {};
  for (const key of GAME_KEYS) {
    const value = readJson(key);
    if (value !== null) state[key] = value as Json;
  }
  const { error } = await supabase
    .from("game_state")
    .upsert({ user_id: userId, state, updated_at: new Date().toISOString() });
  if (error) throw error;
}

async function pushDirty() {
  const userId = currentUserId;
  if (!userId || dirty.size === 0) return;
  // Sem consentimento, fica tudo guardado no aparelho e sobe depois do aceite.
  const sections = pushableSections([...dirty], Boolean(getUserProfile().consentAt));
  if (sections.length === 0) return;
  dirty.clear();

  try {
    if (sections.includes("measurements")) await pushMeasurements(userId);
    if (sections.includes("profile")) await pushProfile(userId);
    if (sections.includes("game")) await pushGame(userId);
    if (dirty.size === 0) localStorage.removeItem(PENDING_KEY);
    else localStorage.setItem(PENDING_KEY, serializePending(dirty));
  } catch (error) {
    // Mantém marcado para tentar de novo na próxima mudança ou quando a rede voltar.
    sections.forEach((section) => dirty.add(section));
    console.warn("[sync] Falha ao enviar, tentando de novo depois.", error);
  }
}

export function flushSync() {
  clearTimeout(pushTimer);
  pushing = (pushing ?? Promise.resolve()).then(pushDirty);
  return pushing;
}

function markDirty(section: Section) {
  if (applyingRemote || !currentUserId) return;
  dirty.add(section);
  localStorage.setItem(PENDING_KEY, serializePending(dirty));
  clearTimeout(pushTimer);
  pushTimer = setTimeout(flushSync, PUSH_DELAY_MS);
}

const onMeasurements = () => {
  markDirty("measurements");
  // Registrar mexe nos períodos premiados (game) mesmo quando não rende ATP.
  markDirty("game");
};
const onProfile = () => markDirty("profile");
const onGame = () => markDirty("game");
const onOnline = () => void flushSync();

// ---- download ----

async function pull(userId: string, mergeLocal: boolean) {
  const [measurementRows, profileResult, gameResult] = await Promise.all([
    // Paginado: sem isso o Supabase corta em 1.000 linhas e o histórico antigo some.
    // Ordem estável (data + id) para as páginas não repetirem nem pularem linhas.
    fetchAllPages((from, to) =>
      supabase
        .from("measurements")
        .select("*")
        .order("measured_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("game_state").select("state").eq("user_id", userId).maybeSingle(),
  ]);
  if (profileResult.error) throw profileResult.error;
  if (gameResult.error) throw gameResult.error;

  const remoteMeasurements = measurementRows.map(fromRow);
  const remoteGame = gameResult.data?.state as Record<string, unknown> | undefined;
  const remoteProfile = profileResult.data;
  // farm_name só fica preenchido depois do primeiro envio do app; consent_at, depois da entrada.
  const remoteProfileUsed = Boolean(remoteProfile?.farm_name || remoteProfile?.consent_at);

  let measurements = remoteMeasurements;
  if (mergeLocal) {
    // Dados feitos antes do login neste aparelho: junta com a nuvem sem duplicar.
    const extras = getMeasurements()
      .filter(
        (item) =>
          !remoteMeasurements.some((remote) => remote.id === item.id || sameReading(remote, item)),
      )
      .map((item) => (UUID_RE.test(item.id) ? item : { ...item, id: crypto.randomUUID() }));
    measurements = [...remoteMeasurements, ...extras];
    if (extras.length) dirty.add("measurements");
  }
  localStorage.setItem(MEASUREMENTS_KEY, JSON.stringify(measurements));
  localStorage.setItem(
    SYNCED_IDS_KEY,
    serializeSyncedIds(remoteMeasurements.map((item) => item.id)),
  );

  if (remoteProfile && (remoteProfileUsed || !mergeLocal)) {
    localStorage.setItem(
      PROFILE_STORAGE_KEY,
      JSON.stringify({
        name: remoteProfile.name ?? "",
        farmName: remoteProfile.farm_name ?? "",
        diabetesType: remoteProfile.diabetes_type,
        careFor: remoteProfile.care_for ?? undefined,
        targetMin: remoteProfile.target_min,
        targetMax: remoteProfile.target_max,
        reminders: remoteProfile.reminders,
        birthDate: remoteProfile.birth_date ?? undefined,
        treatment: remoteProfile.treatment ?? undefined,
        consentAt: remoteProfile.consent_at ?? undefined,
        onboardedAt: remoteProfile.onboarded_at ?? undefined,
        healthRecord: remoteProfile.health_record ?? undefined,
        healthPrompt: remoteProfile.health_prompt ?? undefined,
      }),
    );
  } else {
    dirty.add("profile");
  }

  if (remoteGame && Object.keys(remoteGame).length > 0) {
    for (const key of GAME_KEYS) {
      if (key in remoteGame) localStorage.setItem(key, JSON.stringify(remoteGame[key]));
      else localStorage.removeItem(key);
    }
  } else if (mergeLocal) {
    dirty.add("game");
  }

  localStorage.setItem(OWNER_KEY, userId);
  notifyAll();
}

/** Já baixou os dados desta conta neste aparelho? Antes disso o perfil local pode estar vazio. */
export function hasPulledFor(userId: string) {
  return localStorage.getItem(OWNER_KEY) === userId;
}

export function clearLocalData() {
  [...LOCAL_DATA_KEYS, OWNER_KEY, PENDING_KEY, SYNCED_IDS_KEY].forEach((key) =>
    localStorage.removeItem(key),
  );
  notifyAll();
}

export async function startSync(userId: string) {
  if (currentUserId === userId) return;
  stopSync();

  const owner = localStorage.getItem(OWNER_KEY);
  if (owner && owner !== userId) clearLocalData();

  currentUserId = userId;
  ALL_EVENTS.forEach((name) => {
    const handler =
      name === MEASUREMENTS_CHANGED_EVENT
        ? onMeasurements
        : name === PROFILE_CHANGED_EVENT
          ? onProfile
          : onGame;
    window.addEventListener(name, handler);
  });
  window.addEventListener("online", onOnline);

  try {
    // Mudanças deste aparelho que não chegaram a subir vão primeiro, para o download
    // não apagá-las.
    // Só o que mudou aqui: reenviar o perfil antigo apagaria a ficha feita em outro aparelho.
    const pending = owner === userId ? parsePending(localStorage.getItem(PENDING_KEY)) : [];
    if (pending.length) {
      pending.forEach((section) => dirty.add(section));
      await flushSync();
      // Sem rede: fica com o que está no aparelho e tenta subir depois.
      if (dirty.size > 0) return;
    }
    await pull(userId, owner !== userId);
    await flushSync();
  } catch (error) {
    console.warn("[sync] Falha ao baixar os dados da nuvem.", error);
  }
}

export function stopSync() {
  clearTimeout(pushTimer);
  window.removeEventListener(MEASUREMENTS_CHANGED_EVENT, onMeasurements);
  window.removeEventListener(PROFILE_CHANGED_EVENT, onProfile);
  GAME_EVENTS.forEach((name) => window.removeEventListener(name, onGame));
  window.removeEventListener("online", onOnline);
  currentUserId = null;
  dirty.clear();
}
