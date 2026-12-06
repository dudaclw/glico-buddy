// Quais partes ainda precisam subir para a nuvem, e se podem subir.
// Sem imports "@/" para o teste rodar no node (scripts/check-sync-pending.ts).

export const SECTIONS = ["measurements", "profile", "game"] as const;
export type Section = (typeof SECTIONS)[number];

export function serializePending(sections: Iterable<Section>) {
  return JSON.stringify([...sections]);
}

export function parsePending(raw: string | null): Section[] {
  if (raw === null) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (Array.isArray(value)) return SECTIONS.filter((section) => value.includes(section));
  } catch {
    // cai no formato antigo abaixo
  }
  // Formato antigo ("1") ou ilegível: não diz o que mudou, então envia tudo, como antes.
  return [...SECTIONS];
}

/** Dado de saúde só sobe para a nuvem depois do consentimento (LGPD). */
export function pushableSections(dirty: Section[], hasConsent: boolean) {
  return hasConsent ? dirty : [];
}
