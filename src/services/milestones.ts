// Marcos de uso que só servem à experiência deste aparelho (checklist e pedido de conta).
// Não são dado de saúde e não sobem para a nuvem.

export const MILESTONES_STORAGE_KEY = "nivelo_milestones";
export const MILESTONES_CHANGED_EVENT = "nivelo_milestones_changed";
/** Vale só para a sessão do navegador: avisa a home que a pessoa acabou de sair do onboarding. */
export const JUST_ONBOARDED_KEY = "nivelo_just_onboarded";

export type Milestones = {
  /** Quando gerou o primeiro relatório em PDF. */
  firstPdfAt?: string;
  /** Marco (3 ou 7 registros) em que fechou o cartão "criar conta" pela última vez. */
  accountPromptDismissedAt?: number;
};

function canUseStorage() {
  return typeof window !== "undefined" && Boolean(window.localStorage);
}

export function getMilestones(): Milestones {
  if (!canUseStorage()) return {};
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(MILESTONES_STORAGE_KEY) ?? "{}");
    if (!value || typeof value !== "object") return {};
    const raw = value as Record<string, unknown>;
    return {
      firstPdfAt: typeof raw.firstPdfAt === "string" ? raw.firstPdfAt : undefined,
      accountPromptDismissedAt:
        typeof raw.accountPromptDismissedAt === "number" ? raw.accountPromptDismissedAt : undefined,
    };
  } catch {
    return {};
  }
}

export function updateMilestones(patch: Milestones) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(
    MILESTONES_STORAGE_KEY,
    JSON.stringify({ ...getMilestones(), ...patch }),
  );
  window.dispatchEvent(new Event(MILESTONES_CHANGED_EVENT));
}

export function markFirstPdf() {
  if (!getMilestones().firstPdfAt) updateMilestones({ firstPdfAt: new Date().toISOString() });
}

export function markJustOnboarded() {
  if (typeof window !== "undefined") window.sessionStorage.setItem(JUST_ONBOARDED_KEY, "1");
}

/** Lê e apaga: a animação de chegada acontece uma vez só. */
export function consumeJustOnboarded() {
  if (typeof window === "undefined") return false;
  const value = window.sessionStorage.getItem(JUST_ONBOARDED_KEY) === "1";
  window.sessionStorage.removeItem(JUST_ONBOARDED_KEY);
  return value;
}
