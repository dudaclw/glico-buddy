// Rode com: node --experimental-strip-types scripts/check-onboarding.ts
// Regras da spec 2026-12-04-onboarding-ativacao-design.md que não dependem de tela.
import assert from "node:assert/strict";
import { shouldShowAccountPrompt } from "../src/services/accountPrompt.ts";
import { suggestPeriodForHour } from "../src/types/measurement.ts";

// Convite para criar conta: no 3º registro; fechado, volta no 7º; fechado de novo, some.
assert.equal(shouldShowAccountPrompt(0, 0), false);
assert.equal(shouldShowAccountPrompt(2, 0), false);
assert.equal(shouldShowAccountPrompt(3, 0), true);
assert.equal(shouldShowAccountPrompt(5, 1), false);
assert.equal(shouldShowAccountPrompt(7, 1), true);
assert.equal(shouldShowAccountPrompt(30, 2), false);

// Primeiro registro: período sugerido pela hora do celular.
assert.equal(suggestPeriodForHour(3), "madrugada");
assert.equal(suggestPeriodForHour(7), "jejum");
assert.equal(suggestPeriodForHour(12), "antes_almoco");
assert.equal(suggestPeriodForHour(14), "depois_almoco");
assert.equal(suggestPeriodForHour(19), "antes_jantar");
assert.equal(suggestPeriodForHour(23), "antes_dormir");

console.log("onboarding ok");
