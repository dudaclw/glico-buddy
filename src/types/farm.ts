export type FarmPlotStatus = "empty" | "growing" | "completed";
export type FarmPlantStage = "seed" | "sprout" | "growing" | "completed";

export type FarmPlot = {
  id: string;
  plantId: string | null;
  status: FarmPlotStatus;
};

export type FarmPlant = {
  id: string;
  seedItemId: string;
  plotId: string;
  name: string;
  currentGrowth: number;
  growthRequiredRecords: number;
  stage: FarmPlantStage;
  plantedAt: string;
  completedAt?: string;
  // Última vez que um registro "regou" a planta. Sem o campo, conta o plantio.
  lastWateredAt?: string;
  diedAt?: string;
};

export interface Farm {
  totalMeasurements: number;
  plots: FarmPlot[];
  plants: FarmPlant[];
}

export type FarmPlantingResult = {
  success: boolean;
  message: string;
  farm: Farm;
  rewardAmount?: number;
};

export type FarmAdvanceResult = {
  farm: Farm;
  progressedPlants: FarmPlant[];
  completedPlants: FarmPlant[];
};

// Desbloqueio progressivo (Bloco C): a fazenda abre no 1º dia com 3 canteiros; o 4º e o
// 5º se abrem sozinhos com dias de registro, e o 6º e o 7º são comprados com ATP.
export const FARM_PLOT_COUNT = 3;
export const FARM_MAX_PLOT_COUNT = 7;

// Canteiros que se abrem com o hábito: número do canteiro e dias com registro necessários.
export const FARM_USAGE_UNLOCKS = [
  { plot: 4, days: 3 },
  { plot: 5, days: 7 },
] as const;

/** Quantos canteiros os dias com registro já abriram. */
export function plotsUnlockedByUsage(daysWithRecords: number) {
  return (
    FARM_PLOT_COUNT + FARM_USAGE_UNLOCKS.filter((unlock) => daysWithRecords >= unlock.days).length
  );
}

/** O próximo canteiro que abre com o uso, se ainda houver algum. */
export function nextUsageUnlock(currentPlotCount: number) {
  return FARM_USAGE_UNLOCKS.find((unlock) => unlock.plot > currentPlotCount) ?? null;
}

// Preço do próximo canteiro, do 6º em diante.
const FARM_PLOT_PRICES: Record<number, number> = {
  6: 150,
  7: 300,
};

export function getNextPlotPrice(currentPlotCount: number): number | null {
  return FARM_PLOT_PRICES[currentPlotCount + 1] ?? null;
}

export const FARM_STAGE_LABELS: Record<FarmPlantStage, string> = {
  seed: "Semente",
  sprout: "Brotinho",
  growing: "Crescendo",
  completed: "Completa",
};

export const FARM_STAGE_ICONS: Record<FarmPlantStage, string> = {
  seed: "🌱",
  sprout: "🌿",
  growing: "🌾",
  completed: "🌼",
};

export const SEED_COMPLETED_ICONS: Record<string, string> = {
  seed_lettuce: "🥬",
  seed_carrot: "🥕",
  seed_tomato: "🍅",
  seed_strawberry: "🍓",
  seed_corn: "🌽",
  seed_sunflower: "🌻",
  seed_pumpkin: "🎃",
  seed_tulip: "🌷",
  seed_watermelon: "🍉",
};

export const DECORATION_ICONS: Record<string, string> = {
  deco_fence: "🪵",
  deco_flowers: "🌼",
  deco_basket: "🧺",
  deco_fountain: "⛲",
  deco_chicken: "🐓",
};

export function getFarmPlantStage(currentGrowth: number, growthRequiredRecords: number) {
  if (growthRequiredRecords <= 0 || currentGrowth >= growthRequiredRecords) return "completed";

  const progressRatio = currentGrowth / growthRequiredRecords;
  if (progressRatio >= 0.66) return "growing";
  if (progressRatio >= 0.33) return "sprout";
  return "seed";
}

// Água é o registro: cada medição rega todas as plantas. Sem registro, elas
// ficam com sede, murcham e acabam morrendo. Prazos em dias de calendário.
export type FarmPlantHealth = "ok" | "thirsty" | "wilted" | "dead";
export const THIRSTY_AFTER_DAYS = 2;
export const WILTED_AFTER_DAYS = 3;
export const DEAD_AFTER_DAYS = 5;

export const FARM_HEALTH_LABELS: Record<FarmPlantHealth, string> = {
  ok: "Regada",
  thirsty: "Com sede",
  wilted: "Murchando",
  dead: "Secou",
};

function localDayNumber(date: Date) {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000);
}

export function getDaysWithoutWater(plant: FarmPlant, now = new Date()) {
  const lastWatered = new Date(plant.lastWateredAt ?? plant.plantedAt);
  if (Number.isNaN(lastWatered.getTime())) return 0;
  return Math.max(0, localDayNumber(now) - localDayNumber(lastWatered));
}

export function getPlantHealth(plant: FarmPlant, now = new Date()): FarmPlantHealth {
  if (plant.diedAt) return "dead";
  // Planta pronta espera a colheita sem murchar.
  if (plant.stage === "completed") return "ok";
  const days = getDaysWithoutWater(plant, now);
  if (days >= DEAD_AFTER_DAYS) return "dead";
  if (days >= WILTED_AFTER_DAYS) return "wilted";
  if (days >= THIRSTY_AFTER_DAYS) return "thirsty";
  return "ok";
}

export function getFarmPlantIcon(plant: FarmPlant) {
  if (getPlantHealth(plant) === "dead") return "🥀";
  if (plant.stage === "completed") {
    return SEED_COMPLETED_ICONS[plant.seedItemId] ?? FARM_STAGE_ICONS.completed;
  }

  return FARM_STAGE_ICONS[plant.stage];
}
