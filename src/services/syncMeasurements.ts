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
