// Rode com: node --experimental-strip-types scripts/check-activation.ts
import assert from "node:assert/strict";
import {
  ACTIVATION_DAYS,
  firstSteps,
  isActivated,
  recordDays,
  shouldPromptAccount,
  showExampleChart,
  suggestPeriod,
} from "../src/services/activation.ts";

// Dias com registro: conta dias diferentes, não registros.
assert.equal(recordDays([]), 0);
assert.equal(recordDays(["2026-12-01", "2026-12-01", "2026-12-02"]), 2);

// Ativação (definição inicial do plano): registros em 3 dias diferentes.
assert.equal(ACTIVATION_DAYS, 3);
assert.equal(isActivated(["2026-12-01", "2026-12-01", "2026-12-02"]), false);
assert.equal(isActivated(["2026-12-01", "2026-12-02", "2026-12-04"]), true);

// Gráfico de exemplo só enquanto não há 3 dias de registros.
assert.equal(showExampleChart(["2026-12-01"]), true);
assert.equal(showExampleChart(["2026-12-01", "2026-12-02", "2026-12-03"]), false);

// Período sugerido pela hora local.
assert.equal(suggestPeriod(6), "jejum");
assert.equal(suggestPeriod(8), "cafe_manha");
assert.equal(suggestPeriod(12), "antes_almoco");
assert.equal(suggestPeriod(15), "depois_almoco");
assert.equal(suggestPeriod(19), "antes_jantar");
assert.equal(suggestPeriod(21), "depois_jantar");
assert.equal(suggestPeriod(23), "antes_dormir");
assert.equal(suggestPeriod(3), "madrugada");

// Primeiros passos: 3 itens na ordem do valor; o 3º muda com o perfil.
const self = firstSteps("self", {
  hasRecord: true,
  reminders: false,
  hasAccount: false,
  pdfDone: false,
});
assert.deepEqual(
  self.map((s) => s.id),
  ["record", "reminders", "pdf"],
);
assert.deepEqual(
  self.map((s) => s.done),
  [true, false, false],
);
const child = firstSteps("child", {
  hasRecord: false,
  reminders: true,
  hasAccount: true,
  pdfDone: false,
});
assert.deepEqual(
  child.map((s) => s.id),
  ["record", "reminders", "account"],
);
assert.deepEqual(
  child.map((s) => s.done),
  [false, true, true],
);

// Pedido de conta: no 3º registro e de novo no 7º; nunca com conta.
const ask = (count: number, dismissedAt?: number, hasAccount = false) =>
  shouldPromptAccount({ hasAccount, recordCount: count, dismissedAt });
assert.equal(ask(2), false);
assert.equal(ask(3), true);
assert.equal(ask(5, 3), false);
assert.equal(ask(7, 3), true);
assert.equal(ask(9, 7), false);
assert.equal(ask(3, undefined, true), false);

console.log("ok: activation");
