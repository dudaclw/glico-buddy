// Convite para criar conta (spec 2026-12-04-onboarding-ativacao-design.md).
// O app funciona sem conta; o convite aparece no 3º registro e, se a pessoa fechar,
// volta no 7º. Fechado de novo, some (o aviso "só neste celular" continua).
// Sem imports "@/" para o teste rodar no node (scripts/check-account-prompt.ts).

export const ACCOUNT_PROMPT_STORAGE_KEY = "glicotrack_account_prompt";
export const ACCOUNT_PROMPT_CHANGED_EVENT = "glicotrack_account_prompt_changed";

/** Registros a partir dos quais o convite aparece, na ordem das tentativas. */
export const ACCOUNT_PROMPT_AT = [3, 7] as const;

export function shouldShowAccountPrompt(recordCount: number, dismissals: number) {
  const threshold = ACCOUNT_PROMPT_AT[dismissals];
  return threshold !== undefined && recordCount >= threshold;
}

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function getAccountPromptDismissals() {
  if (!canUseStorage()) return 0;
  try {
    const value = JSON.parse(window.localStorage.getItem(ACCOUNT_PROMPT_STORAGE_KEY) ?? "{}");
    const dismissals = Number(value?.dismissals);
    return Number.isInteger(dismissals) && dismissals > 0 ? dismissals : 0;
  } catch {
    return 0;
  }
}

export function dismissAccountPrompt() {
  if (!canUseStorage()) return;
  window.localStorage.setItem(
    ACCOUNT_PROMPT_STORAGE_KEY,
    JSON.stringify({ dismissals: getAccountPromptDismissals() + 1 }),
  );
  window.dispatchEvent(new Event(ACCOUNT_PROMPT_CHANGED_EVENT));
}
