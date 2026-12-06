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
