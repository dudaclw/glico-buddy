import { createFileRoute, Link } from "@tanstack/react-router";
import { Award, ChevronRight, PackageCheck, ShoppingBasket, X } from "lucide-react";
import { useEffect, useState } from "react";
import gatoImage from "../../gato.png";
import { CozyCard } from "@/components/cozy";
import { FarmScene } from "@/components/farm";
import { useFarm } from "@/hooks/useFarm";
import { useFarmCollection } from "@/hooks/useFarmCollection";
import { useFarmShop } from "@/hooks/useFarmShop";
import { useProfile } from "@/hooks/useProfile";
import { useRewards } from "@/hooks/useRewards";
import {
  expandFarm,
  getDaysWithRecords,
  harvestPlot,
  plantSeedOnPlot,
  removeDeadPlant,
} from "@/services/farm";
import { farmShopItems, getFarmShopItem, type FarmInventoryItem } from "@/services/farmShop";
import {
  DECORATION_ICONS,
  FARM_HEALTH_LABELS,
  FARM_STAGE_LABELS,
  getDaysWithoutWater,
  getFarmPlantIcon,
  getPlantHealth,
  getNextPlotPrice,
  nextUsageUnlock,
  SEED_COMPLETED_ICONS,
  type Farm,
  type FarmPlot,
} from "@/types/farm";

const farmSeeds = farmShopItems.filter((item) => item.type === "seed");
const farmDecorations = farmShopItems.filter((item) => item.type === "decoration");

export const Route = createFileRoute("/app/farm")({
  component: FarmPage,
});

function FarmPage() {
  const { farm, refreshFarm } = useFarm();
  const { collection } = useFarmCollection();
  const { inventory, buyItem, refreshInventory } = useFarmShop();
  const { profile } = useProfile();
  const { rewards } = useRewards();
  const [shopOpen, setShopOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [shopMessage, setShopMessage] = useState("");
  const [shopMessageType, setShopMessageType] = useState<"success" | "error">("success");
  const [farmMessage, setFarmMessage] = useState("");
  const [farmMessageType, setFarmMessageType] = useState<"success" | "error">("success");
  const [plotsOpen, setPlotsOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const seedInventory = inventory.filter((item) => item.type === "seed");
  const nextPlotPrice = getNextPlotPrice(farm.plots.length);
  // Canteiros 4 e 5 abrem com dias de registro; o 6º e o 7º são comprados com ATP.
  const usageUnlock = nextUsageUnlock(farm.plots.length);
  const daysWithRecords = usageUnlock ? getDaysWithRecords() : 0;
  const ownedDecorations = farmDecorations.filter((item) =>
    inventory.some((inventoryItem) => inventoryItem.itemId === item.id),
  );

  useEffect(() => {
    if (!shopMessage) return;

    const timeoutId = window.setTimeout(() => {
      setShopMessage("");
    }, 3000);

    return () => window.clearTimeout(timeoutId);
  }, [shopMessage]);

  function buyShopItem(itemId: string) {
    const result = buyItem(itemId);
    setShopMessage(result.message);
    setShopMessageType(result.success ? "success" : "error");
  }

  function openShop() {
    setShopOpen(true);
    setShopMessage("");
  }

  function plantSeed(seedItemId: string, plotId: string) {
    const result = plantSeedOnPlot(seedItemId, plotId);
    setFarmMessage(result.message);
    setFarmMessageType(result.success ? "success" : "error");
    refreshFarm();
    refreshInventory();
  }

  function harvestPlotAndFree(plotId: string) {
    const result = harvestPlot(plotId);
    setFarmMessage(result.message);
    setFarmMessageType(result.success ? "success" : "error");
    refreshFarm();
  }

  function removeDeadPlantFromPlot(plotId: string) {
    const result = removeDeadPlant(plotId);
    setFarmMessage(result.message);
    setFarmMessageType(result.success ? "success" : "error");
    refreshFarm();
  }

  function expandFarmPlots() {
    const result = expandFarm();
    setFarmMessage(result.message);
    setFarmMessageType(result.success ? "success" : "error");
    refreshFarm();
  }

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 bg-farm-background" />
      <div className="pointer-events-none fixed left-[58%] top-[clamp(15rem,33vh,17rem)] z-20 flex -translate-x-1/2 items-end gap-2">
        <img
          src={gatoImage}
          alt=""
          className="h-20 w-auto select-none pixel-mascot"
          draggable={false}
        />
      </div>
      {ownedDecorations.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-[calc(clamp(20rem,48vh,24rem)-2.5rem)] z-20 px-4"
        >
          <div className="mx-auto flex max-w-[24rem] items-end justify-center gap-3">
            {ownedDecorations.map((item) => (
              <span key={item.id} className="text-xl leading-none drop-shadow-sm">
                {DECORATION_ICONS[item.id]}
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="pointer-events-none fixed inset-x-0 top-[clamp(20rem,48vh,24rem)] z-20 px-4">
        <div className="mx-auto max-w-md">
          <FarmScene farm={farm} highlightCurrent showNumbers />
        </div>
      </div>
      <header className="fixed inset-x-0 top-3 z-30 px-16">
        <div className="mx-auto grid max-w-md justify-items-center gap-2">
          <h1 className="max-w-full break-words text-center text-3xl font-bold leading-tight text-foreground">
            {profile.farmName}
          </h1>
          <span className="shrink-0 rounded-2xl border border-transparent bg-accent px-3 py-1 text-sm font-bold text-foreground shadow-tile">
            ATP: {rewards.careDrops}
          </span>
        </div>
      </header>
      <button
        type="button"
        onClick={openShop}
        className="fixed right-4 top-4 z-40 grid h-12 w-12 place-items-center rounded-2xl border border-transparent bg-accent text-foreground shadow-cozy active:scale-95"
        aria-label="Abrir lojinha da fazenda"
      >
        <ShoppingBasket className="h-6 w-6" strokeWidth={2.2} />
      </button>
      <button
        type="button"
        onClick={() => setInventoryOpen(true)}
        className="fixed left-4 top-4 z-40 grid h-12 w-12 place-items-center rounded-2xl border border-transparent bg-accent text-foreground shadow-cozy active:scale-95"
        aria-label="Abrir inventário da fazenda"
      >
        <PackageCheck className="h-6 w-6" strokeWidth={2.2} />
      </button>

      <div
        className="fixed inset-x-0 bottom-[calc(10.5rem+env(safe-area-inset-bottom))] top-[calc(clamp(20rem,48vh,24rem)+clamp(3.75rem,18vw,6rem)+0.75rem)] z-10 overflow-y-auto overscroll-contain px-4 pb-9"
        style={{
          WebkitMaskImage: "linear-gradient(to bottom, black calc(100% - 28px), transparent 100%)",
          maskImage: "linear-gradient(to bottom, black calc(100% - 28px), transparent 100%)",
        }}
      >
        <div className="mx-auto grid max-w-md gap-3">
          <button
            type="button"
            onClick={() => setPlotsOpen(true)}
            className="flex w-full items-center justify-between gap-3 rounded-[1.35rem] border border-border bg-card px-4 py-3 text-left shadow-cozy active:scale-[0.99]"
          >
            <span className="grid gap-0.5">
              <span className="text-base font-bold text-foreground">Canteiros</span>
              <span className="text-xs font-bold text-muted-foreground">
                {farm.plots.length} canteiro{farm.plots.length === 1 ? "" : "s"} ·{" "}
                {farm.plants.length} planta{farm.plants.length === 1 ? "" : "s"}
              </span>
            </span>
            <ChevronRight className="h-6 w-6 shrink-0 text-foreground" strokeWidth={2.2} />
          </button>

          <button
            type="button"
            onClick={() => setCollectionOpen(true)}
            className="flex w-full items-center justify-between gap-3 rounded-[1.35rem] border border-border bg-success px-4 py-3 text-left shadow-cozy active:scale-[0.99]"
          >
            <span className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-accent text-muted-foreground">
                <Award className="h-5 w-5" />
              </span>
              <span className="grid gap-0.5">
                <span className="text-base font-bold text-foreground">Coleção</span>
                <span className="text-xs font-bold text-primary">
                  {farmSeeds.filter((item) => (collection[item.id] ?? 0) > 0).length}/
                  {farmSeeds.length} colhidas pelo menos uma vez
                </span>
              </span>
            </span>
            <ChevronRight className="h-6 w-6 shrink-0 text-foreground" strokeWidth={2.2} />
          </button>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 px-4">
        <Link
          to="/app/new"
          className="mx-auto flex min-h-16 max-w-md items-center justify-between rounded-[1.35rem] border border-transparent bg-primary px-5 text-white shadow-cozy transition active:scale-[0.98]"
        >
          <span className="text-lg font-bold">Ganhe ATP</span>
          <ChevronRight className="h-7 w-7" strokeWidth={2.2} />
        </Link>
      </div>

      {shopOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 px-3 pb-3 pt-10 backdrop-blur-sm">
          <div className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-[1.5rem] border border-border bg-card p-4 shadow-cozy">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-foreground">Lojinha da Fazenda</h2>
                <p className="mt-1 text-sm font-bold text-muted-foreground">
                  Seu saldo: {rewards.atp} ATP
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShopOpen(false)}
                aria-label="Fechar lojinha"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-transparent bg-accent text-foreground shadow-tile active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {shopMessage && (
              <p
                className={`mb-3 rounded-2xl px-3 py-2 text-sm font-bold ${
                  shopMessageType === "success"
                    ? "bg-success text-foreground"
                    : "bg-destructive/10 text-destructive"
                }`}
              >
                {shopMessage}
              </p>
            )}

            {(
              [
                { label: "Sementes", items: farmSeeds },
                { label: "Decorações", items: farmDecorations },
              ] as const
            ).map((section) => (
              <div key={section.label} className="mb-4 grid gap-2 last:mb-0">
                <p className="text-xs font-bold text-muted-foreground">{section.label}</p>
                {section.items.map((item) => {
                  const owned =
                    item.type === "decoration" &&
                    inventory.some((inventoryItem) => inventoryItem.itemId === item.id);
                  const affordable = rewards.atp >= item.price;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-border bg-card p-3 shadow-tile"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-foreground">
                            {item.type === "decoration" ? `${DECORATION_ICONS[item.id]} ` : ""}
                            {item.name}
                          </p>
                          <p className="mt-1 text-xs font-bold text-muted-foreground">
                            {item.description}
                          </p>
                          <p className="mt-2 text-xs font-bold text-primary">
                            {item.type === "seed" ? "Semente" : "Decoração"} · {item.price} ATP
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => buyShopItem(item.id)}
                          disabled={owned || !affordable}
                          className="shrink-0 rounded-2xl border border-transparent bg-primary px-3 py-2 text-xs font-bold text-white shadow-tile active:scale-95 disabled:cursor-not-allowed disabled:border-border disabled:bg-border disabled:text-[#8a806b] disabled:active:scale-100"
                        >
                          {owned ? "Comprado" : "Comprar"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {plotsOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 px-3 pb-3 pt-10 backdrop-blur-sm">
          <div className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-[1.5rem] border border-border bg-card p-4 shadow-cozy">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-foreground">Canteiros</h2>
                <p className="mt-1 text-sm font-bold text-muted-foreground">
                  {farm.plants.length} planta{farm.plants.length === 1 ? "" : "s"} na fazendinha ·{" "}
                  {seedInventory.reduce((total, item) => total + item.quantity, 0)} sementes no
                  estoque
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlotsOpen(false)}
                aria-label="Fechar canteiros"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-transparent bg-accent text-foreground shadow-tile active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {farmMessage && (
              <p
                className={`mb-3 rounded-2xl border px-3 py-2 text-sm font-bold shadow-tile ${
                  farmMessageType === "success"
                    ? "border-primary bg-success text-foreground"
                    : "border-border bg-destructive/10 text-destructive"
                }`}
              >
                {farmMessage}
              </p>
            )}

            <div className="grid gap-2">
              {farm.plots.map((plot, index) => (
                <FarmPlotRow
                  key={plot.id}
                  plot={plot}
                  plotNumber={index + 1}
                  farm={farm}
                  seedInventory={seedInventory}
                  onPlant={plantSeed}
                  onHarvest={harvestPlotAndFree}
                  onRemoveDead={removeDeadPlantFromPlot}
                />
              ))}

              {usageUnlock ? (
                <p className="rounded-2xl border border-dashed border-muted-foreground bg-card px-3 py-3 text-center text-xs font-bold text-muted-foreground">
                  O canteiro {usageUnlock.plot} abre com {usageUnlock.days} dias com registro ·
                  faltam {Math.max(0, usageUnlock.days - daysWithRecords)}
                </p>
              ) : nextPlotPrice !== null ? (
                <button
                  type="button"
                  onClick={expandFarmPlots}
                  disabled={rewards.atp < nextPlotPrice}
                  className="rounded-2xl border border-dashed border-muted-foreground bg-card px-3 py-3 text-sm font-bold text-muted-foreground shadow-tile active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100"
                >
                  + Desbloquear canteiro {farm.plots.length + 1} · {nextPlotPrice} ATP
                </button>
              ) : (
                <p className="rounded-2xl border border-dashed border-muted-foreground bg-card px-3 py-3 text-center text-xs font-bold text-muted-foreground">
                  Fazenda no tamanho máximo ({farm.plots.length} canteiros).
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {collectionOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 px-3 pb-3 pt-10 backdrop-blur-sm">
          <div className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-[1.5rem] border border-border bg-card p-4 shadow-cozy">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-foreground">Coleção</h2>
                <p className="mt-1 text-sm font-bold text-muted-foreground">
                  {farmSeeds.filter((item) => (collection[item.id] ?? 0) > 0).length}/
                  {farmSeeds.length} colhidas pelo menos uma vez
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCollectionOpen(false)}
                aria-label="Fechar coleção"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-transparent bg-accent text-foreground shadow-tile active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {farmSeeds.map((item) => {
                const count = collection[item.id] ?? 0;
                const unlocked = count > 0;
                return (
                  <div
                    key={item.id}
                    className={`grid gap-1 rounded-2xl border p-3 text-center shadow-tile ${
                      unlocked ? "border-border bg-card" : "border-border bg-success"
                    }`}
                  >
                    <span className="text-2xl">
                      {unlocked ? SEED_COMPLETED_ICONS[item.id] : "❔"}
                    </span>
                    <span
                      className={`text-xs font-bold ${unlocked ? "text-foreground" : "text-muted-foreground"}`}
                    >
                      {item.name.replace(/^Semente de\s+/i, "")}
                    </span>
                    <span className="text-[10px] font-bold text-muted-foreground">
                      {unlocked
                        ? `${count}x colhida${count === 1 ? "" : "s"}`
                        : "Ainda não colhida"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {inventoryOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 px-3 pb-3 pt-10 backdrop-blur-sm">
          <div className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-[1.5rem] border border-border bg-card p-4 shadow-cozy">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-foreground">Inventário</h2>
                <p className="mt-1 text-sm font-bold text-muted-foreground">
                  {inventory.length} item{inventory.length === 1 ? "" : "s"} guardado
                  {inventory.length === 1 ? "" : "s"}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInventoryOpen(false)}
                aria-label="Fechar inventário"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-transparent bg-accent text-foreground shadow-tile active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {inventory.length === 0 ? (
              <p className="rounded-2xl border border-border bg-card px-3 py-3 text-sm font-bold text-muted-foreground shadow-tile">
                Nenhuma semente comprada ainda.
              </p>
            ) : (
              <div className="grid gap-2">
                {inventory.map((item) => {
                  const shopItem = getFarmShopItem(item.itemId);
                  return (
                    <div
                      key={item.itemId}
                      className="flex items-center justify-between rounded-2xl border border-border bg-card px-3 py-3 text-sm font-bold text-foreground shadow-tile"
                    >
                      <span>{shopItem?.name ?? item.itemId}</span>
                      <span>x{item.quantity}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function FarmPlotRow({
  plot,
  plotNumber,
  farm,
  seedInventory,
  onPlant,
  onHarvest,
  onRemoveDead,
}: {
  plot: FarmPlot;
  plotNumber: number;
  farm: Farm;
  seedInventory: FarmInventoryItem[];
  onPlant: (seedItemId: string, plotId: string) => void;
  onHarvest: (plotId: string) => void;
  onRemoveDead: (plotId: string) => void;
}) {
  const plant = plot.plantId
    ? (farm.plants.find((candidate) => candidate.id === plot.plantId) ?? null)
    : null;
  const health = plant ? getPlantHealth(plant) : "ok";
  const badge =
    health !== "ok"
      ? { label: FARM_HEALTH_LABELS[health], className: "bg-warning text-warning-foreground" }
      : plot.status === "completed"
        ? { label: "Completa", className: "bg-success text-foreground" }
        : { label: "Crescendo", className: "bg-accent text-foreground" };

  return (
    <div className="rounded-2xl border border-border bg-card p-3 shadow-tile">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-foreground">Canteiro {plotNumber}</p>
          {plant ? (
            <>
              <p className="mt-1 text-xs font-bold text-muted-foreground">
                {getFarmPlantIcon(plant)} {plant.name} · {FARM_STAGE_LABELS[plant.stage]}
              </p>
              <p className="mt-1 text-xs font-bold text-primary">
                {plant.currentGrowth}/{plant.growthRequiredRecords} registros
              </p>
              {(health === "thirsty" || health === "wilted") && (
                <p className="mt-1 text-xs font-bold text-warning-foreground">
                  💧 Sem água há {getDaysWithoutWater(plant)} dias. Registre para regar.
                </p>
              )}
            </>
          ) : (
            <p className="mt-1 text-xs font-bold text-muted-foreground">Status: vazio</p>
          )}
        </div>
        {plant ? (
          <span
            className={`shrink-0 rounded-2xl px-3 py-1 text-xs font-bold shadow-tile ${badge.className}`}
          >
            {badge.label}
          </span>
        ) : null}
      </div>

      {plant ? (
        health === "dead" ? (
          <button
            type="button"
            onClick={() => onRemoveDead(plot.id)}
            className="mt-3 w-full rounded-2xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-bold text-destructive shadow-tile active:scale-95"
          >
            Remover planta seca
          </button>
        ) : plot.status === "completed" ? (
          <button
            type="button"
            onClick={() => onHarvest(plot.id)}
            className="mt-3 w-full rounded-2xl border border-transparent bg-accent px-3 py-2 text-xs font-bold text-foreground shadow-tile active:scale-95"
          >
            Colher e liberar canteiro
          </button>
        ) : (
          <div className="mt-3 h-4 rounded-full border border-primary bg-card p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all"
              style={{
                width: `${Math.min(100, (plant.currentGrowth / plant.growthRequiredRecords) * 100)}%`,
              }}
            />
          </div>
        )
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {seedInventory.length === 0 ? (
            <span className="rounded-2xl bg-muted px-3 py-2 text-xs font-bold text-muted-foreground">
              Sem sementes
            </span>
          ) : (
            seedInventory.map((item) => {
              const plantName = getFarmShopItem(item.itemId)?.name.replace(/^Semente de\s+/i, "");
              return (
                <button
                  key={item.itemId}
                  type="button"
                  onClick={() => onPlant(item.itemId, plot.id)}
                  title={`Plantar ${plantName ?? "semente"}`}
                  aria-label={`Plantar ${plantName ?? "semente"} (${item.quantity} no estoque)`}
                  className="flex items-center gap-1 rounded-2xl border border-transparent bg-primary px-2.5 py-1.5 text-xs font-bold text-white shadow-tile active:scale-95"
                >
                  <span className="text-base leading-none">
                    {SEED_COMPLETED_ICONS[item.itemId] ?? "🌱"}
                  </span>
                  <span>x{item.quantity}</span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
