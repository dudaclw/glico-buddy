// Rode com: node --experimental-strip-types scripts/check-care-messages.ts
import assert from "node:assert/strict";
import {
  dayCompleteMessage,
  homeTitle,
  pronounOf,
  recordedByLine,
  reminderMessage,
  savedMessage,
  withArticle,
} from "../src/services/careMessages.ts";

const lia = { name: "lia souza", article: "a" as const };
const theo = { name: "Theo", article: "o" as const };
const semArtigo = { name: "Ari" };

// Exemplos das Regras de produto.
assert.equal(homeTitle(lia), "Como a Lia está hoje?");
assert.equal(reminderMessage(lia), "Vamos checar a glicemia da Lia?");
assert.equal(savedMessage(lia), "Pronto, a glicemia da Lia foi registrada.");
assert.equal(dayCompleteMessage(lia), "Hoje vocês registraram todas as medições da Lia.");

assert.equal(homeTitle(theo), "Como o Theo está hoje?");
assert.equal(savedMessage(theo), "Pronto, a glicemia do Theo foi registrada.");

// Sem artigo informado: frase continua correta, sem chutar o gênero.
assert.equal(homeTitle(semArtigo), "Como Ari está hoje?");
assert.equal(reminderMessage(semArtigo), "Vamos checar a glicemia de Ari?");
assert.equal(withArticle(semArtigo), "Ari");
assert.equal(pronounOf(undefined), "dessa criança");

assert.equal(recordedByLine("paulo henrique"), "registrado por Paulo");
assert.equal(recordedByLine(undefined), "");

// Perfil de criança ainda sem nome: palavra comum, sem virar nome próprio.
assert.equal(
  homeTitle({ name: "criança", article: "a", generic: true }),
  "Como a criança está hoje?",
);
assert.equal(
  reminderMessage({ name: "criança", article: "a", generic: true }),
  "Vamos checar a glicemia da criança?",
);

console.log("care messages ok");
