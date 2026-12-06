import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CozyCard, PixelMascot } from "@/components/cozy";
import {
  Choice,
  Field,
  GhostButton,
  MultiChoice,
  PrimaryButton,
  StepBar,
} from "@/components/formBits";
import { useProfile } from "@/hooks/useProfile";
import {
  CGM_LABELS,
  CONDITION_LABELS,
  HEALTH_BLOCKS,
  HEALTH_LIMITS,
  HYPO_COUNT_LABELS,
  HYPO_SYMPTOMS_LABELS,
  isHealthRecordComplete,
  normalizeHealthRecord,
  OTHER_MED_LABELS,
  type HealthBlock,
  type HealthRecord,
} from "@/services/healthRecord";

export const Route = createFileRoute("/app/health")({
  validateSearch: (search: Record<string, unknown>): { block?: HealthBlock } =>
    HEALTH_BLOCKS.includes(search.block as HealthBlock)
      ? { block: search.block as HealthBlock }
      : {},
  component: HealthForm,
});

const TITLES: Record<HealthBlock, string> = {
  diagnosis: "Diagnóstico",
  treatment: "Tratamento",
  exams: "Últimos exames",
  hypo: "Hipoglicemias",
  conditions: "Outras condições",
};

const YES_NO = { yes: "Sim", no: "Não" } as const;

function HealthForm() {
  const { block } = Route.useSearch();
  const { profile, setProfile } = useProfile();
  const [index, setIndex] = useState(block ? HEALTH_BLOCKS.indexOf(block) : 0);
  const [draft, setDraft] = useState<HealthRecord>(profile.healthRecord);
  const [done, setDone] = useState(false);

  // O perfil vem do aparelho depois da hidratação.
  useEffect(() => setDraft(profile.healthRecord), [profile.healthRecord]);

  const current = HEALTH_BLOCKS[index];
  const update = (patch: Partial<HealthRecord>) => setDraft((d) => ({ ...d, ...patch }));

  const advance = (save: boolean) => {
    const base = save ? draft : profile.healthRecord;
    const seenBlocks = base.seenBlocks.includes(current)
      ? base.seenBlocks
      : [...base.seenBlocks, current];
    const record = normalizeHealthRecord({
      ...base,
      seenBlocks,
      updatedAt: new Date().toISOString(),
    });
    setProfile({ ...profile, healthRecord: record });
    // Abre o próximo bloco ainda não visto; sem nenhum, a ficha está pronta.
    const next = HEALTH_BLOCKS.findIndex((b, i) => i > index && !record.seenBlocks.includes(b));
    if (next >= 0) setIndex(next);
    else if (isHealthRecordComplete(record)) setDone(true);
    else setIndex(HEALTH_BLOCKS.findIndex((b) => !record.seenBlocks.includes(b)));
  };

  if (done) {
    return (
      <div className="space-y-4 pt-2">
        <CozyCard className="space-y-4 text-center">
          <div className="flex justify-center">
            <PixelMascot />
          </div>
          <h1 className="text-2xl font-black">Ficha completa!</h1>
          <p className="text-sm font-bold text-muted-foreground">
            Ela vai aparecer no seu relatório em PDF. Dá para editar quando quiser pelo Perfil.
          </p>
          <Link
            to="/app"
            className="block min-h-14 rounded-[1.35rem] bg-primary px-5 py-4 text-lg font-bold text-white shadow-cozy"
          >
            Voltar ao início
          </Link>
        </CozyCard>
      </div>
    );
  }

  return (
    <div className="space-y-4 pt-2">
      <header>
        <p className="text-sm font-black uppercase tracking-wide text-primary">Ficha de saúde</p>
        <h1 className="text-3xl font-black">{TITLES[current]}</h1>
        <p className="mt-1 text-sm font-bold text-muted-foreground">
          Bloco {index + 1} de {HEALTH_BLOCKS.length}. Tudo é opcional.
        </p>
      </header>
      <StepBar current={index + 1} total={HEALTH_BLOCKS.length} />

      <CozyCard className="space-y-4">
        {current === "diagnosis" && (
          <>
            <Field label="Ano do diagnóstico">
              <NumberInput
                value={draft.diagnosisYear}
                onChange={(diagnosisYear) => update({ diagnosisYear })}
                min={1900}
                max={new Date().getFullYear()}
                placeholder="Ex.: 2015"
              />
            </Field>
            <Field label="Médico(a) que acompanha (opcional)">
              <input
                value={draft.doctorName ?? ""}
                onChange={(e) => update({ doctorName: e.target.value })}
                maxLength={200}
                className="cozy-input"
              />
            </Field>
          </>
        )}

        {current === "treatment" && (
          <>
            <Field label="Insulinas que usa e dose habitual">
              <textarea
                value={draft.insulins ?? ""}
                onChange={(e) => update({ insulins: e.target.value })}
                maxLength={200}
                rows={2}
                placeholder="Ex.: Glargina 20 UI à noite; Lispro conforme contagem"
                className="cozy-input"
              />
            </Field>
            <MultiChoice
              label="Outros remédios para diabetes"
              options={OTHER_MED_LABELS}
              value={draft.otherMeds}
              onChange={(otherMeds) => update({ otherMeds })}
            />
            {draft.otherMeds?.includes("outro") && (
              <Field label="Qual outro?">
                <input
                  value={draft.otherMedsNote ?? ""}
                  onChange={(e) => update({ otherMedsNote: e.target.value })}
                  maxLength={200}
                  className="cozy-input"
                />
              </Field>
            )}
            <Choice
              label="Usa sensor contínuo de glicose?"
              options={CGM_LABELS}
              value={draft.cgm}
              onChange={(cgm) => update({ cgm })}
            />
          </>
        )}

        {current === "exams" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Última HbA1c (%)">
                <NumberInput
                  value={draft.hba1c}
                  onChange={(hba1c) => update({ hba1c })}
                  min={HEALTH_LIMITS.hba1c[0]}
                  max={HEALTH_LIMITS.hba1c[1]}
                  step={0.1}
                  placeholder="Ex.: 7,2"
                />
              </Field>
              <Field label="Mês do exame">
                <input
                  type="month"
                  value={draft.hba1cMonth ?? ""}
                  onChange={(e) => update({ hba1cMonth: e.target.value || undefined })}
                  className="cozy-input"
                />
              </Field>
              <Field label="Peso (kg)">
                <NumberInput
                  value={draft.weightKg}
                  onChange={(weightKg) => update({ weightKg })}
                  min={HEALTH_LIMITS.weightKg[0]}
                  max={HEALTH_LIMITS.weightKg[1]}
                  step={0.1}
                />
              </Field>
              <Field label="Altura (cm)">
                <NumberInput
                  value={draft.heightCm}
                  onChange={(heightCm) => update({ heightCm })}
                  min={HEALTH_LIMITS.heightCm[0]}
                  max={HEALTH_LIMITS.heightCm[1]}
                />
              </Field>
            </div>
          </>
        )}

        {current === "hypo" && (
          <>
            <Choice
              label="Nos últimos 3 meses, quantas vezes ficou abaixo de 70 mg/dL?"
              options={HYPO_COUNT_LABELS}
              value={draft.hypoCount3m}
              onChange={(hypoCount3m) => update({ hypoCount3m })}
            />
            <Choice
              label="Já teve uma hipo grave, em que precisou da ajuda de outra pessoa?"
              options={YES_NO}
              value={draft.severeHypo === undefined ? undefined : draft.severeHypo ? "yes" : "no"}
              onChange={(v) => update({ severeHypo: v === "yes" })}
            />
            <Choice
              label="Costuma perceber os sintomas quando a glicemia cai?"
              options={HYPO_SYMPTOMS_LABELS}
              value={draft.hypoSymptoms}
              onChange={(hypoSymptoms) => update({ hypoSymptoms })}
            />
          </>
        )}

        {current === "conditions" && (
          <>
            <MultiChoice
              label="Tem alguma destas condições?"
              options={CONDITION_LABELS}
              value={draft.conditions}
              onChange={(conditions) => update({ conditions })}
            />
            <Field label="Outra (opcional)">
              <input
                value={draft.conditionsNote ?? ""}
                onChange={(e) => update({ conditionsNote: e.target.value })}
                maxLength={200}
                className="cozy-input"
              />
            </Field>
          </>
        )}

        <PrimaryButton onClick={() => advance(true)}>Salvar e continuar</PrimaryButton>
        <GhostButton onClick={() => advance(false)}>Pular</GhostButton>
      </CozyCard>
    </div>
  );
}

function NumberInput({
  value,
  onChange,
  min,
  max,
  step = 1,
  placeholder,
}: {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  min: number;
  max: number;
  step?: number;
  placeholder?: string;
}) {
  // Texto livre enquanto digita (aceita vírgula); o valor fora da faixa é descartado ao salvar.
  const [text, setText] = useState(value === undefined ? "" : String(value).replace(".", ","));
  useEffect(() => {
    setText(value === undefined ? "" : String(value).replace(".", ","));
  }, [value]);
  const parsed = Number(text.replace(",", "."));
  const invalid = text !== "" && (!Number.isFinite(parsed) || parsed < min || parsed > max);

  return (
    <>
      <input
        inputMode={step < 1 ? "decimal" : "numeric"}
        value={text}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value.replace(/[^\d.,]/g, ""))}
        onBlur={() => onChange(text === "" || invalid ? undefined : parsed)}
        aria-invalid={invalid}
        className="cozy-input"
      />
      {invalid && (
        <span className="mt-1 block text-xs font-bold text-destructive">
          Use um valor entre {String(min).replace(".", ",")} e {String(max).replace(".", ",")}.
        </span>
      )}
    </>
  );
}
