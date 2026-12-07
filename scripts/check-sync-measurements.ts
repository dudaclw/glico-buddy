// Rode com: node --experimental-strip-types scripts/check-sync-measurements.ts
import assert from "node:assert/strict";
import {
  fetchAllPages,
  idsToDelete,
  parseSyncedIds,
  serializeSyncedIds,
} from "../src/services/syncMeasurements.ts";

// Dois aparelhos: o aparelho A está desatualizado e não conhece a medição "b-nova",
// criada no aparelho B. Ao enviar, A só pode apagar o que ele mesmo excluiu ("a-2").
const syncedOnA = ["a-1", "a-2"];
const localOnA = ["a-1"];
assert.deepEqual(idsToDelete(syncedOnA, localOnA), ["a-2"]);
assert.ok(!idsToDelete(syncedOnA, localOnA).includes("b-nova"));

// Aparelho sem histórico de sincronização (versão antiga): não apaga nada.
assert.deepEqual(idsToDelete([], ["x"]), []);
assert.deepEqual(idsToDelete(parseSyncedIds(null), []), []);

// Ids repetidos não geram exclusão duplicada.
assert.deepEqual(idsToDelete(["a", "a"], []), ["a"]);

// Persistência dos ids.
assert.deepEqual(parseSyncedIds(serializeSyncedIds(["a", "b", "a"])), ["a", "b"]);
assert.deepEqual(parseSyncedIds("{lixo"), []);
assert.deepEqual(parseSyncedIds('["a", 3, null]'), ["a"]);

// Paginação: 2.500 linhas com limite de 1.000 por consulta chegam todas.
const table = Array.from({ length: 2500 }, (_, i) => i);
const calls: Array<[number, number]> = [];
const all = await fetchAllPages(async (from, to) => {
  calls.push([from, to]);
  return { data: table.slice(from, to + 1), error: null };
});
assert.equal(all.length, 2500);
assert.deepEqual(calls, [
  [0, 999],
  [1000, 1999],
  [2000, 2999],
]);

// Exatamente 1.000 linhas: busca mais uma página (vazia) e para.
const exact = await fetchAllPages(async (from, to) => ({
  data: table.slice(0, 1000).slice(from, to + 1),
  error: null,
}));
assert.equal(exact.length, 1000);

// Erro em qualquer página interrompe tudo (nada de lista parcial tratada como completa).
await assert.rejects(
  fetchAllPages(async (from) => ({
    data: from === 0 ? table.slice(0, 1000) : null,
    error: new Error("rede"),
  })),
);

console.log("sync measurements ok");

// Entrar numa conta que já tem dados (registros feitos antes do login): juntar, nunca apagar.
{
  const { localExtras } = await import("../src/services/syncMeasurements.ts");
  const m = (id: string, date: string, glucoseValue: number, time = "08:00") => ({
    id,
    date,
    time,
    period: "jejum",
    glucoseValue,
  });
  const cloud = [m("c1", "2026-10-01", 110), m("c2", "2026-10-02", 95)];
  const phone = [
    m("p1", "2026-12-04", 120), // novo: entra
    m("p2", "2026-10-01", 110), // mesma leitura que c1: não duplica
    m("c2", "2026-10-02", 95), // mesmo id: não duplica
    m("p3", "2026-12-04", 120), // repetido no próprio celular: entra uma vez só
  ];
  const extras = localExtras(cloud, phone);
  assert.deepEqual(
    extras.map((item) => item.id),
    ["p1"],
  );
  // Nada da nuvem some: o resultado é nuvem + extras.
  const merged = [...cloud, ...extras];
  assert.ok(cloud.every((item) => merged.includes(item)));
  // Nuvem vazia (conta nova): tudo do celular sobe, sem duplicatas.
  assert.deepEqual(
    localExtras([], phone).map((item) => item.id),
    ["p1", "p2", "c2"],
  );
  console.log("ok: merge ao entrar na conta");
}
