// Rode com: node --experimental-strip-types scripts/check-sync-pending.ts
import assert from "node:assert/strict";
import { parsePending, pushableSections, serializePending } from "../src/services/syncPending.ts";

// Só as seções de fato alteradas ficam pendentes: um registro offline não reenvia o perfil
// antigo deste aparelho por cima da ficha preenchida em outro.
assert.deepEqual(parsePending(null), []);
assert.deepEqual(parsePending(serializePending(["measurements", "game"])), ["measurements", "game"]);
assert.deepEqual(parsePending(serializePending(new Set(["profile"] as const))), ["profile"]);
// Formato antigo ("1") não dizia o quê: assume tudo, como antes.
assert.deepEqual(parsePending("1"), ["measurements", "profile", "game"]);
assert.deepEqual(parsePending('["profile","xyz"]'), ["profile"]);
assert.deepEqual(parsePending("{lixo"), ["measurements", "profile", "game"]);

// Nada de dado de saúde sobe para a nuvem antes do consentimento.
assert.deepEqual(pushableSections(["measurements", "profile"], false), []);
assert.deepEqual(pushableSections(["measurements", "profile"], true), ["measurements", "profile"]);

console.log("sync pending ok");
