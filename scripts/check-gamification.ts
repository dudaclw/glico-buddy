// Rode com: node --experimental-strip-types scripts/check-gamification.ts
// Regras do Bloco C: ATP só pelo hábito de registrar; fazenda com desbloqueio progressivo.
import assert from "node:assert/strict";
import { claimGlucoseRecordReward } from "../src/services/rewards.ts";
import {
  FARM_PLOT_COUNT,
  getNextPlotPrice,
  nextUsageUnlock,
  plotsUnlockedByUsage,
} from "../src/types/farm.ts";
import type { Measurement } from "../src/types/measurement.ts";

function reading(glucoseValue: number, period: Measurement["period"], date = "2026-12-04") {
  return {
    id: `${date}-${period}-${glucoseValue}`,
    date,
    period,
    glucose: glucoseValue,
    glucoseValue,
    rewardGranted: false,
    createdAt: `${date}T10:00:00.000Z`,
  } satisfies Measurement;
}

// ATP nunca depende do valor: alta, baixa e na meta rendem o mesmo.
for (const value of [45, 110, 320]) {
  const result = claimGlucoseRecordReward(reading(value, "jejum"), []);
  assert.equal(result.rewardAmount, 10, `glicemia ${value} deveria render 10 ATP`);
  assert.equal(result.counted, true);
}

// Insulina informada é parte do registro: +5, também sem olhar o valor.
assert.equal(
  claimGlucoseRecordReward({ ...reading(250, "antes_almoco"), insulinUnits: 4 }, []).rewardAmount,
  15,
);

// O mesmo período no mesmo dia não paga de novo.
assert.equal(
  claimGlucoseRecordReward(reading(100, "jejum"), [reading(300, "jejum")]).rewardAmount,
  0,
);

// Fazenda: abre no 1º dia com 3 canteiros; 4º com 3 dias, 5º com 7 dias de registro.
assert.equal(FARM_PLOT_COUNT, 3);
assert.equal(plotsUnlockedByUsage(0), 3);
assert.equal(plotsUnlockedByUsage(2), 3);
assert.equal(plotsUnlockedByUsage(3), 4);
assert.equal(plotsUnlockedByUsage(7), 5);
assert.equal(plotsUnlockedByUsage(60), 5);
assert.deepEqual(nextUsageUnlock(3), { plot: 4, days: 3 });
assert.deepEqual(nextUsageUnlock(4), { plot: 5, days: 7 });
assert.equal(nextUsageUnlock(5), null);

// O 6º e o 7º continuam comprados com ATP; antes disso não há compra.
assert.equal(getNextPlotPrice(3), null);
assert.equal(getNextPlotPrice(5), 150);
assert.equal(getNextPlotPrice(6), 300);
assert.equal(getNextPlotPrice(7), null);

console.log("gamification ok");
