// Rode com: node --experimental-strip-types scripts/check-health-record.ts
import assert from "node:assert/strict";
import {
  HEALTH_BLOCKS,
  healthRecordPdfLines,
  isHealthRecordComplete,
  localDateKey,
  normalizeHealthRecord,
  shouldShowHealthPrompt,
} from "../src/services/healthRecord.ts";

const now = new Date(2026, 11, 1, 12, 0);
const n = (value: unknown) => normalizeHealthRecord(value, now);

// Normalização
assert.deepEqual(n(null), { seenBlocks: [] });
assert.equal(n({ hba1c: 7.2, weightKg: 80, heightCm: 170 }).hba1c, 7.2);
assert.equal(n({ hba1c: 40 }).hba1c, undefined);
assert.equal(n({ hba1c: "abc" }).hba1c, undefined);
assert.equal(n({ hba1c: 3 }).hba1c, 3);
assert.equal(n({ weightKg: 0 }).weightKg, undefined);
assert.equal(n({ weightKg: 400 }).weightKg, 400);
assert.equal(n({ heightCm: 300 }).heightCm, undefined);
assert.equal(n({ diagnosisYear: 2027 }).diagnosisYear, undefined);
assert.equal(n({ diagnosisYear: 2026 }).diagnosisYear, 2026);
assert.equal(n({ diagnosisYear: 1899 }).diagnosisYear, undefined);
assert.deepEqual(n({ conditions: ["hipertensao", "xyz"] }).conditions, ["hipertensao"]);
assert.deepEqual(n({ otherMeds: ["glp1", 3] }).otherMeds, ["glp1"]);
assert.deepEqual(n({ seenBlocks: ["exams", "nope", "exams"] }).seenBlocks, ["exams"]);
assert.equal(n({ cgm: "medtronic" }).cgm, undefined);
assert.equal(n({ hypoCount3m: "4-10" }).hypoCount3m, "4-10");
assert.equal(n({ severeHypo: "sim" }).severeHypo, undefined);
assert.equal(n({ hba1cMonth: "2026-13" }).hba1cMonth, undefined);
assert.equal(n({ doctorName: "  Dra. Ana  " }).doctorName, "Dra. Ana");
assert.equal(n({ insulins: "x".repeat(250) }).insulins?.length, 200);
assert.equal(n({ conditionsNote: "   " }).conditionsNote, undefined);

// Completa
assert.equal(isHealthRecordComplete({ seenBlocks: [...HEALTH_BLOCKS] }), true);
assert.equal(isHealthRecordComplete({ seenBlocks: HEALTH_BLOCKS.slice(0, 4) }), false);

// Convite
const empty = { seenBlocks: [] };
const fresh = { dismissals: 0 };
assert.equal(shouldShowHealthPrompt({ activated: true, record: empty, prompt: fresh, today: "2026-12-02" }), "none");
assert.equal(
  shouldShowHealthPrompt({ activated: true, onboardedAt: new Date(2026, 11, 2, 8).toISOString(), record: empty, prompt: fresh, today: "2026-12-02" }),
  "none",
);
const lateNight = new Date(2026, 11, 1, 23, 50).toISOString();
assert.equal(shouldShowHealthPrompt({ activated: true, onboardedAt: lateNight, record: empty, prompt: fresh, today: "2026-12-01" }), "none");
assert.equal(shouldShowHealthPrompt({ activated: true, onboardedAt: lateNight, record: empty, prompt: fresh, today: "2026-12-02" }), "fullscreen");
assert.equal(
  shouldShowHealthPrompt({ activated: true, onboardedAt: lateNight, record: { seenBlocks: [...HEALTH_BLOCKS] }, prompt: fresh, today: "2026-12-02" }),
  "none",
);
assert.equal(
  shouldShowHealthPrompt({ activated: true, onboardedAt: lateNight, record: empty, prompt: { dismissals: 0, lastShown: "2026-12-02" }, today: "2026-12-02" }),
  "card",
);
assert.equal(shouldShowHealthPrompt({ activated: true, onboardedAt: lateNight, record: empty, prompt: { dismissals: 3 }, today: "2026-12-05" }), "card");

// A ficha só é convidada depois da ativação (3 dias com registro), não no 2º dia.
assert.equal(
  shouldShowHealthPrompt({ activated: false, onboardedAt: lateNight, record: empty, prompt: fresh, today: "2026-12-05" }),
  "none",
);

assert.equal(localDateKey(new Date(2026, 11, 1, 23, 50)), "2026-12-01");

// PDF
assert.deepEqual(healthRecordPdfLines({ seenBlocks: [] }), []);
assert.ok(healthRecordPdfLines({ hba1c: 7.2, hba1cMonth: "2026-10", seenBlocks: [] }).includes("HbA1c: 7,2% (10/2026)"));
const bmi = healthRecordPdfLines({ weightKg: 80, heightCm: 170, seenBlocks: [] });
assert.ok(bmi.includes("IMC: 27,7"), bmi.join(" | "));
assert.ok(
  healthRecordPdfLines({ conditions: ["hipertensao", "rins"], seenBlocks: [] }).some((line) => line.includes("Hipertensão")),
);

console.log("health record ok");

// Idade em anos completos (usada no Perfil e no PDF da consulta).
{
  const { ageInYears } = await import("../src/services/healthRecord.ts");
  const now = new Date(2026, 11, 2); // 2 dez 2026
  assert.equal(ageInYears("2000-12-02", now), 26);
  assert.equal(ageInYears("2000-12-03", now), 25);
  assert.equal(ageInYears(undefined, now), undefined);
  assert.equal(ageInYears("lixo", now), undefined);
  console.log("age ok");
}
