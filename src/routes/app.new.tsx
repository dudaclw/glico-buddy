import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, CheckCircle2, Clock3, Droplet, Leaf, NotebookPen } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CozyCard, GlucoseStatusBadge, InsulinStepper, PeriodSelector } from "@/components/cozy";
import { FarmFeedbackModal } from "@/components/farm";
import { useMeasurements } from "@/hooks/useMeasurements";
import { useProfile } from "@/hooks/useProfile";
import { ofSubject, savedMessage } from "@/services/careMessages";
import { progressFarmPlantsAfterGlucoseRecord } from "@/services/farm";
import type { FarmAdvanceResult } from "@/types/farm";
import { MAX_REWARDED_RECORDS_PER_DAY } from "@/services/rewards";
import {
  GLUCOSE_MAX,
  GLUCOSE_MIN,
  isValidGlucose,
  TARGET_MAX,
  TARGET_MIN,
  type PeriodId,
} from "@/types/measurement";
import { formatDateKey } from "@/utils/measurementCalculations";

export const Route = createFileRoute("/app/new")({
  component: NewMeasurement,
});

function NewMeasurement() {
  const now = useMemo(() => new Date(), []);
  const [date, setDate] = useState(formatDateKey(now));
  const [time, setTime] = useState(
    `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
  );
  const [glucose, setGlucose] = useState("");
  const [period, setPeriod] = useState<PeriodId | "">("");
  const [insulinUnits, setInsulinUnits] = useState(0);
  const [notes, setNotes] = useState("");
  const [saved, setSaved] = useState(false);
  const [savedReward, setSavedReward] = useState(0);
  const [savedCounted, setSavedCounted] = useState(false);
  const [farmFeedback, setFarmFeedback] = useState<FarmAdvanceResult | null>(null);
  const [attemptedSave, setAttemptedSave] = useState(false);
  const { measurements, createMeasurement } = useMeasurements();
  const { profile } = useProfile();
  // O perfil vem do aparelho: no SSR ele ainda não existe, então o texto muda só no cliente.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Perfil cuidador: o app fala da criança pelo nome (Regras de produto).
  const caring = mounted && profile.careFor === "other" && profile.name.trim() !== "";

  const glucoseValue = useMemo(() => Number(glucose), [glucose]);
  const validationErrors = useMemo(() => {
    const errors: string[] = [];
    if (!glucose) {
      errors.push("Informe a glicemia em mg/dL.");
    } else if (!isValidGlucose(glucoseValue)) {
      errors.push(`Glicemia deve ficar entre ${GLUCOSE_MIN} e ${GLUCOSE_MAX} mg/dL.`);
    }
    if (!period) errors.push("Escolha o período do dia.");
    if (!date) errors.push("Informe a data da medição.");
    if (insulinUnits < 0) errors.push("Unidades de insulina não podem ser negativas.");
    return errors;
  }, [date, glucose, glucoseValue, insulinUnits, period]);
  const canSave = validationErrors.length === 0;

  // Prévia do ATP, espelhando claimGlucoseRecordReward: só na meta fixa, um por período
  // e até o limite diário. É só uma estimativa para o botão; quem paga é o serviço.
  const sameDay = measurements.filter((item) => item.date === date);
  const atpPreview =
    canSave &&
    glucoseValue >= TARGET_MIN &&
    glucoseValue <= TARGET_MAX &&
    !sameDay.some((item) => item.period === period) &&
    sameDay.length < MAX_REWARDED_RECORDS_PER_DAY
      ? 10 + (insulinUnits > 0 ? 5 : 0) + (sameDay.length === 2 ? 15 : 0)
      : 0;

  function save() {
    setAttemptedSave(true);
    if (!canSave) return;
    if (!period) return;
    const result = createMeasurement({
      date,
      time,
      period,
      glucoseValue,
      insulinUnits,
      notes,
    });
    // Só o primeiro registro de cada período faz a fazenda crescer, senão apagar
    // e registrar de novo viraria atalho para colher.
    const farmResult = result.counted ? progressFarmPlantsAfterGlucoseRecord() : null;
    setFarmFeedback(farmResult && farmResult.progressedPlants.length > 0 ? farmResult : null);
    setSavedReward(result.rewardAmount);
    setSavedCounted(result.counted);
    setSaved(true);
    setAttemptedSave(false);
    setGlucose("");
    setPeriod("");
    setNotes("");
    window.setTimeout(() => {
      setSaved(false);
      setSavedReward(0);
      setFarmFeedback(null);
    }, 2000);
  }

  return (
    <div className="space-y-4 pb-2 pt-2">
      <header>
        <p className="text-sm font-bold text-primary">Registrar</p>
        <h1 className="text-3xl font-bold text-foreground">Nova medição</h1>
        <p className="mt-1 text-sm font-bold text-muted-foreground">
          {caring ? `Glicemia ${ofSubject(profile)}.` : "Mais um registro, mais informação."}
        </p>
      </header>

      {saved && (
        <div className="flex items-center gap-3 rounded-[1.25rem] border border-primary bg-success px-4 py-3 text-foreground shadow-cozy">
          <CheckCircle2 className="h-6 w-6" />
          <div>
            <p className="text-sm font-bold">
              {caring ? savedMessage(profile) : "Registro salvo."}
            </p>
            <p className="text-xs font-bold">
              {savedReward > 0
                ? `Você ganhou +${savedReward} ATP.`
                : savedCounted
                  ? "Fora do alvo não rende ATP, mas o registro conta para a fazenda."
                  : "Este período já foi registrado hoje (ou o limite diário foi atingido)."}
            </p>
          </div>
        </div>
      )}

      {farmFeedback && <FarmFeedbackModal result={farmFeedback} rewardAmount={savedReward} />}

      <CozyCard className="p-5">
        <label className="text-xs font-bold text-muted-foreground">Glicemia mg/dL</label>
        <div className="mt-2 flex items-end gap-3">
          <input
            inputMode="numeric"
            pattern="[0-9]*"
            value={glucose}
            onChange={(event) => setGlucose(event.target.value.replace(/\D/g, "").slice(0, 3))}
            className="w-full bg-transparent text-7xl font-bold leading-none text-foreground outline-none placeholder:text-border"
            placeholder="000"
            autoFocus
          />
          {glucoseValue > 0 && (
            <div className="mb-2 shrink-0">
              <GlucoseStatusBadge value={glucoseValue} />
            </div>
          )}
        </div>
        {glucose && !isValidGlucose(glucoseValue) && (
          <p className="mt-2 text-sm font-bold text-warning-foreground">
            Glicemia deve ficar entre {GLUCOSE_MIN} e {GLUCOSE_MAX} mg/dL.
          </p>
        )}
      </CozyCard>

      <div className="grid grid-cols-2 gap-3">
        <CozyCard className="p-3">
          <label className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
            <CalendarDays className="h-4 w-4" />
            Data
          </label>
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="cozy-input mt-2"
          />
        </CozyCard>
        <CozyCard className="p-3">
          <label className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
            <Clock3 className="h-4 w-4" />
            Horário
          </label>
          <input
            type="time"
            value={time}
            onChange={(event) => setTime(event.target.value)}
            className="cozy-input mt-2"
          />
        </CozyCard>
      </div>

      <section>
        <div className="mb-2 flex items-center gap-2">
          <Leaf className="h-5 w-5 text-primary" />
          <h2 className="text-sm font-bold text-primary">Período do dia</h2>
        </div>
        <PeriodSelector value={period} onChange={setPeriod} />
      </section>

      {attemptedSave && validationErrors.length > 0 && (
        <CozyCard className="border-border bg-destructive/10 p-3">
          <p className="text-sm font-bold text-destructive">Revise antes de salvar</p>
          <div className="mt-2 grid gap-1 text-sm font-bold text-destructive">
            {validationErrors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </div>
        </CozyCard>
      )}

      <CozyCard>
        <h2 className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
          <Droplet className="h-5 w-5" />
          Insulina aplicada
        </h2>
        <div className="mt-3">
          <InsulinStepper value={insulinUnits} onChange={setInsulinUnits} />
        </div>
        <p className="mt-2 text-xs font-bold text-muted-foreground">
          Use zero se nenhuma unidade foi aplicada. O app só registra: a dose é definida com sua
          equipe de saúde.
        </p>
      </CozyCard>

      <CozyCard>
        <label className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
          <NotebookPen className="h-5 w-5" />
          Observações
        </label>
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={3}
          placeholder="Ex.: caminhei, comi fora, estava ansiosa..."
          className="mt-3 w-full resize-none rounded-2xl border border-border bg-card px-4 py-3 text-sm font-bold text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
        />
      </CozyCard>

      <button
        type="button"
        onClick={save}
        className={`flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-primary px-5 text-lg font-bold text-primary-foreground shadow-cozy transition active:scale-[0.98] ${canSave ? "" : "opacity-70"}`}
      >
        Salvar
        {atpPreview > 0 && (
          <span className="rounded-full bg-hero/60 px-3 py-1 text-sm font-bold">
            +{atpPreview} ATP
          </span>
        )}
      </button>
    </div>
  );
}
