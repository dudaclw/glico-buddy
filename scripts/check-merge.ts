// Rode com: node --experimental-strip-types scripts/check-merge.ts
// Entrar numa conta que já tem dados junta o celular com a nuvem, sem apagar nem duplicar.
import assert from "node:assert/strict";
import { mergeOnSignIn } from "../src/services/syncMeasurements.ts";

const UUID = /^[0-9a-f-]{36}$/;
let counter = 0;
const newId = () => `00000000-0000-4000-8000-${String(++counter).padStart(12, "0")}`;
const uuid = (n: number) => `11111111-1111-4111-8111-${String(n).padStart(12, "0")}`;

const remoteProfiles = [
  { id: uuid(1), kind: "child", name: "Lia" },
  { id: uuid(2), kind: "child", name: "Theo" },
];
const localProfiles = [
  { id: uuid(10), kind: "child", name: "  lia " }, // mesma criança, feita sem conta
  { id: uuid(11), kind: "child", name: "Bia" }, // criança que só existe no celular
];

const remoteMeasurements = [
  {
    id: uuid(100),
    date: "2026-12-01",
    time: "07:00",
    period: "jejum",
    glucoseValue: 110,
    profileId: uuid(1),
  },
  // Medição antiga da nuvem, sem perfil: conta como do primeiro perfil (Lia).
  { id: uuid(101), date: "2026-12-01", time: "12:00", period: "antes_almoco", glucoseValue: 140 },
];
const localMeasurements = [
  // Mesma leitura da nuvem, registrada sem conta: não duplica.
  {
    id: "local-1",
    date: "2026-12-01",
    time: "07:00",
    period: "jejum",
    glucoseValue: 110,
    profileId: uuid(10),
  },
  // Mesma leitura da medição antiga sem perfil: também não duplica.
  {
    id: "local-2",
    date: "2026-12-01",
    time: "12:00",
    period: "antes_almoco",
    glucoseValue: 140,
    profileId: uuid(10),
  },
  // Nova para a Lia: entra, apontando para a Lia da nuvem e com id válido para o banco.
  {
    id: "local-3",
    date: "2026-12-02",
    time: "07:10",
    period: "jejum",
    glucoseValue: 95,
    profileId: uuid(10),
  },
  // Da Bia: entra, e o perfil da Bia é mantido.
  {
    id: uuid(200),
    date: "2026-12-02",
    time: "08:00",
    period: "jejum",
    glucoseValue: 180,
    profileId: uuid(11),
  },
  // Mesmo valor, mesma hora, mas de outra criança: não é duplicata.
  {
    id: uuid(201),
    date: "2026-12-01",
    time: "07:00",
    period: "jejum",
    glucoseValue: 110,
    profileId: uuid(11),
  },
];

const merged = mergeOnSignIn({
  remoteMeasurements,
  localMeasurements,
  remoteProfiles,
  localProfiles,
  isValidId: (id) => UUID.test(id),
  newId,
});

// Nada da nuvem some.
for (const remote of remoteMeasurements) {
  assert.ok(merged.measurements.some((item) => item.id === remote.id));
}
for (const profile of remoteProfiles) assert.ok(merged.profiles.some((p) => p.id === profile.id));

// 2 da nuvem + 3 novas do celular.
assert.equal(merged.measurements.length, 5);
assert.equal(merged.addedMeasurements, 3);

// A Lia do celular virou a Lia da nuvem; a Bia foi mantida.
assert.equal(merged.profileMap.get(uuid(10)), uuid(1));
assert.deepEqual(
  merged.addedProfiles.map((p) => p.name),
  ["Bia"],
);
assert.equal(merged.profiles.length, 3);

const nova = merged.measurements.find((item) => item.glucoseValue === 95);
assert.equal(nova?.profileId, uuid(1));
assert.ok(nova && UUID.test(nova.id), "id local inválido ganha um UUID");

// Rodar de novo com o resultado não duplica nada.
const again = mergeOnSignIn({
  remoteMeasurements: merged.measurements,
  localMeasurements,
  remoteProfiles: merged.profiles,
  localProfiles,
  isValidId: (id) => UUID.test(id),
  newId,
});
assert.equal(again.addedMeasurements, 0);
assert.equal(again.addedProfiles.length, 0);

// Adulto: o perfil próprio do celular vira o da nuvem mesmo com o nome escrito diferente.
const adult = mergeOnSignIn({
  remoteMeasurements: [],
  localMeasurements: [],
  remoteProfiles: [{ id: uuid(300), kind: "self", name: "Rafael Souza" }],
  localProfiles: [{ id: uuid(301), kind: "self", name: "Rafa" }],
  isValidId: (id) => UUID.test(id),
  newId,
});
assert.equal(adult.profileMap.get(uuid(301)), uuid(300));
assert.equal(adult.profiles.length, 1);

console.log("merge ok");
