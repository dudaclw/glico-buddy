// Ativação e primeiros passos do onboarding (plano: seção "Onboarding e ativação").
// Sem imports "@/" para o teste rodar no node (scripts/check-activation.ts).

/** Definição inicial de ativação: registros em 3 dias diferentes. Confirmar no beta. */
export const ACTIVATION_DAYS = 3;

/** Quantos dias diferentes têm pelo menos um registro. */
export function recordDays(dates: Iterable<string>) {
  return new Set(dates).size;
}

export function isActivated(dates: Iterable<string>) {
  return recordDays(dates) >= ACTIVATION_DAYS;
}

/** Enquanto não há dias suficientes, a home mostra um gráfico de exemplo (marcado como tal). */
export function showExampleChart(dates: Iterable<string>) {
  return !isActivated(dates);
}

type SuggestedPeriod =
  | "madrugada"
  | "jejum"
  | "cafe_manha"
  | "antes_almoco"
  | "depois_almoco"
  | "antes_jantar"
  | "depois_jantar"
  | "antes_dormir";

/** Período mais provável para a hora local, só para já vir marcado no primeiro registro. */
export function suggestPeriod(hour: number): SuggestedPeriod {
  if (hour < 5) return "madrugada";
  if (hour < 8) return "jejum";
  if (hour < 11) return "cafe_manha";
  if (hour < 14) return "antes_almoco";
  if (hour < 18) return "depois_almoco";
  if (hour < 20) return "antes_jantar";
  if (hour < 22) return "depois_jantar";
  return "antes_dormir";
}

export type FirstStepId = "record" | "reminders" | "pdf" | "account";
export type FirstStep = { id: FirstStepId; label: string; done: boolean };

/**
 * Checklist "Primeiros passos": 3 itens na ordem do valor.
 * O 3º do cuidador será "convidar outro cuidador" quando o convite existir; até lá é a conta,
 * que é o pré-requisito do convite e protege o histórico.
 */
export function firstSteps(
  kind: "self" | "child",
  state: { hasRecord: boolean; reminders: boolean; hasAccount: boolean; pdfDone: boolean },
): FirstStep[] {
  return [
    { id: "record", label: "Fazer o primeiro registro", done: state.hasRecord },
    { id: "reminders", label: "Ativar lembretes de medição", done: state.reminders },
    kind === "child"
      ? { id: "account", label: "Criar conta para não perder os registros", done: state.hasAccount }
      : { id: "pdf", label: "Gerar o primeiro relatório em PDF", done: state.pdfDone },
  ];
}

/** Marcos em que o app pede a conta com um cartão (e não só o aviso discreto). */
export const ACCOUNT_PROMPT_AT = [3, 7] as const;

/**
 * Pede a conta no 3º registro; se a pessoa fechar, pede de novo no 7º, e depois não insiste.
 * `dismissedAt` é o marco em que ela fechou o cartão pela última vez.
 */
export function shouldPromptAccount(args: {
  hasAccount: boolean;
  recordCount: number;
  dismissedAt?: number;
}) {
  if (args.hasAccount) return false;
  const reached = ACCOUNT_PROMPT_AT.filter((at) => args.recordCount >= at);
  const milestone = reached[reached.length - 1];
  if (milestone === undefined) return false;
  return (args.dismissedAt ?? 0) < milestone;
}
