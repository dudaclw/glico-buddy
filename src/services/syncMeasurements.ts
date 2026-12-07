// Regras de sincronização das medições que não dependem do Supabase nem do navegador.
// Sem imports "@/" para o teste rodar no node (scripts/check-sync-measurements.ts).

/** O Supabase devolve no máximo 1.000 linhas por consulta; acima disso é preciso paginar. */
export const PAGE_SIZE = 1000;

type Page<T> = { data: T[] | null; error: unknown };

/** Busca todas as páginas de uma consulta. `fetchPage` recebe o intervalo inclusivo [from, to]. */
export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<Page<T>>,
  pageSize = PAGE_SIZE,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw error;
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < pageSize) return all;
  }
}

export function serializeSyncedIds(ids: Iterable<string>) {
  return JSON.stringify([...new Set(ids)]);
}

export function parseSyncedIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Medições a apagar na nuvem: só as que este aparelho já viu sincronizadas e depois excluiu.
 * Nunca por diferença com a nuvem: o que outro aparelho criou (e este ainda não baixou)
 * não está em `synced`, então não é apagado.
 */
export function idsToDelete(synced: Iterable<string>, local: Iterable<string>) {
  const localIds = new Set(local);
  return [...new Set(synced)].filter((id) => !localIds.has(id));
}

type Reading = { id: string; date: string; time?: string; period: string; glucoseValue: number };

/** Mesma medição registrada duas vezes (mesmo dia, hora, período e valor). */
export function sameReading(a: Reading, b: Reading) {
  return (
    a.date === b.date &&
    (a.time || "") === (b.time || "") &&
    a.period === b.period &&
    a.glucoseValue === b.glucoseValue
  );
}

/**
 * Entrar numa conta que já tem dados: os registros feitos no aparelho antes do login que ainda
 * não estão na nuvem. Junta, nunca apaga: o resultado é nuvem + estes, e nada da nuvem sai.
 * Duplicatas (mesmo id ou mesma leitura) viram uma só.
 */
export function localExtras<T extends Reading>(remote: T[], local: T[]): T[] {
  const extras: T[] = [];
  for (const item of local) {
    const known = [...remote, ...extras].some(
      (other) => other.id === item.id || sameReading(other, item),
    );
    if (!known) extras.push(item);
  }
  return extras;
}

// ---- entrar numa conta que já tem dados ----

type MergeMeasurement = Reading & { profileId?: string };
type MergeProfile = { id: string; kind: string; name: string };

const sameName = (a: string, b: string) =>
  a.trim().toLocaleLowerCase("pt-BR") === b.trim().toLocaleLowerCase("pt-BR");

/**
 * Junta o que está no aparelho com o que já está na conta, sem apagar nem duplicar
 * (spec 2026-12-04-onboarding-ativacao-design.md):
 * - um perfil local com o mesmo tipo e nome de um da nuvem vira o da nuvem (adulto: basta o
 *   tipo); os outros perfis locais são mantidos;
 * - medições: as da nuvem + as do aparelho que não existem lá (mesmo id ou mesma leitura,
 *   como em `localExtras`, mas comparando também o perfil);
 * Teste em scripts/check-merge.ts.
 */
export function mergeOnSignIn<M extends MergeMeasurement, P extends MergeProfile>(args: {
  remoteMeasurements: M[];
  localMeasurements: M[];
  remoteProfiles: P[];
  localProfiles: P[];
  /** Ids que o banco aceita (UUID); os outros ganham um novo. */
  isValidId: (id: string) => boolean;
  newId: () => string;
}) {
  const { remoteMeasurements, localMeasurements, remoteProfiles, localProfiles } = args;
  const profileMap = new Map<string, string>();
  const keptLocalProfiles: P[] = [];

  for (const local of localProfiles) {
    const match = remoteProfiles.find(
      (remote) =>
        remote.id === local.id ||
        (remote.kind === local.kind &&
          (local.kind === "self" || sameName(remote.name, local.name))),
    );
    if (match) profileMap.set(local.id, match.id);
    else keptLocalProfiles.push(local);
  }

  const defaultLocalProfile = localProfiles[0]?.id;
  // Medições antigas da nuvem, sem perfil, são do primeiro perfil da conta.
  const defaultRemoteProfile = remoteProfiles[0]?.id;
  const added: M[] = [];
  for (const item of localMeasurements) {
    const localProfile = item.profileId ?? defaultLocalProfile;
    const profileId = localProfile ? (profileMap.get(localProfile) ?? localProfile) : undefined;
    const candidate = { ...item, profileId } as M;
    const duplicate = [...remoteMeasurements, ...added].some(
      (other) =>
        other.id === item.id ||
        (sameReading(other, candidate) &&
          (other.profileId ?? defaultRemoteProfile ?? profileId) === profileId),
    );
    if (duplicate) continue;
    added.push(args.isValidId(item.id) ? candidate : ({ ...candidate, id: args.newId() } as M));
  }

  return {
    measurements: [...remoteMeasurements, ...added],
    profiles: [...remoteProfiles, ...keptLocalProfiles],
    addedMeasurements: added.length,
    addedProfiles: keptLocalProfiles,
    profileMap,
  };
}
