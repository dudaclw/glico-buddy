import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  BellOff,
  Check,
  ChevronLeft,
  FileText,
  HeartHandshake,
  Info,
  LineChart,
  Lock,
  RotateCcw,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PixelMascot } from "@/components/cozy";
import { Field } from "@/components/formBits";
import { useMeasurements } from "@/hooks/useMeasurements";
import { useProfile } from "@/hooks/useProfile";
import { authEnabled, useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { suggestPeriod } from "@/services/activation";
import { ofSubject, pronounOf, withArticle } from "@/services/careMessages";
import { progressFarmPlantsAfterGlucoseRecord } from "@/services/farm";
import { localDateKey } from "@/services/healthRecord";
import { createMeasurement } from "@/services/measurements";
import { markJustOnboarded } from "@/services/milestones";
import {
  addCareProfile,
  areValidTargets,
  CARE_FOR_LABELS,
  DEFAULT_PROFILE,
  isUnderChildAge,
  PARENTAL_CONSENT_VERSION,
  TARGET_LIMIT_MAX,
  TARGET_LIMIT_MIN,
  type Article,
  type CareFor,
  type DiabetesType,
} from "@/services/profile";
import {
  GLUCOSE_MAX,
  GLUCOSE_MIN,
  isValidGlucose,
  periods,
  type PeriodId,
} from "@/types/measurement";
import { formatDateKey } from "@/utils/measurementCalculations";

type Search = { novo?: 1 };

export const Route = createFileRoute("/onboarding")({
  // ?novo=1 = adicionar outro perfil de criança (um irmão) a uma conta que já existe.
  validateSearch: (search: Record<string, unknown>): Search =>
    search.novo === 1 || search.novo === "1" ? { novo: 1 } : {},
  component: Onboarding,
});

// Ordem (plano, "Onboarding e ativação"): quem → o mínimo → consentimento → primeiro registro.
// A conta não é pedida aqui: o primeiro valor vem antes do cadastro.
type Step = "welcome" | "who" | "child" | "parental" | "data" | "first";

const ARTICLE_OPTIONS: Array<{ id: Article | "none"; label: string }> = [
  { id: "a", label: "Ela" },
  { id: "o", label: "Ele" },
  { id: "none", label: "Prefiro não dizer" },
];

type Draft = {
  careFor?: CareFor;
  caregiverName: string;
  name: string;
  article?: Article;
  birthDate?: string;
  diabetesType: DiabetesType;
};

function Onboarding() {
  const { loading } = useAuth();
  const navigate = useNavigate();
  const { novo } = Route.useSearch();
  const adding = novo === 1;
  const { profile, setProfile } = useProfile();
  const { measurements } = useMeasurements();
  // Quem já registrava antes desta tela só precisa dar os consentimentos.
  const returning = !adding && measurements.length > 0;
  const [draft, setDraft] = useState<Draft>({
    caregiverName: "",
    name: "",
    diabetesType: DEFAULT_PROFILE.diabetesType,
  });
  const [step, setStep] = useState<Step>(adding ? "child" : "welcome");
  const [consent, setConsent] = useState(false);
  const [parentalConsent, setParentalConsent] = useState(false);
  const [customTarget, setCustomTarget] = useState(false);
  const [targetMin, setTargetMin] = useState(String(DEFAULT_PROFILE.targetMin));
  const [targetMax, setTargetMax] = useState(String(DEFAULT_PROFILE.targetMax));
  const targetsValid = areValidTargets(Number(targetMin), Number(targetMax));

  // Primeiro registro, dentro da entrada.
  const [glucose, setGlucose] = useState("");
  const [period, setPeriod] = useState<PeriodId>(() => suggestPeriod(new Date().getHours()));
  const glucoseOk = isValidGlucose(Number(glucose));
  // Chegada à home: mensagem e depois o oceano sobe ("subir à superfície").
  const [arrival, setArrival] = useState<null | { phase: "msg" | "rise"; saved: boolean }>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  // O perfil só chega do aparelho depois da hidratação (no SSR está vazio): o rascunho e o
  // passo inicial são ajustados aqui. Ao adicionar um irmão, o rascunho começa vazio.
  useEffect(() => {
    if (adding) {
      setDraft((current) => ({ ...current, careFor: "other" }));
      return;
    }
    setDraft({
      careFor: profile.careFor,
      caregiverName: profile.caregiverName,
      name: profile.name,
      article: profile.article,
      birthDate: profile.birthDate,
      diabetesType: profile.diabetesType,
    });
    setTargetMin(String(profile.targetMin));
    setTargetMax(String(profile.targetMax));
    if (
      profile.targetMin !== DEFAULT_PROFILE.targetMin ||
      profile.targetMax !== DEFAULT_PROFILE.targetMax
    ) {
      setCustomTarget(true);
    }
    // Só na chegada: depois disso o rascunho é da pessoa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adding, profile.activeProfileId]);

  const forOther = draft.careFor === "other";
  const [birthInvalid, setBirthInvalid] = useState(false);
  const childUnder12 = forOther && isUnderChildAge(draft.birthDate);
  // Cuidador que já usava o app com o aceite antigo precisa dar o consentimento parental novo.
  const needsParental =
    childUnder12 && (adding || profile.parentalConsentVersion !== PARENTAL_CONSENT_VERSION);

  useEffect(() => {
    if (returning) setStep(needsParental ? "parental" : "data");
  }, [returning, needsParental]);

  if (authEnabled && loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-ocean">
        <PixelMascot className="text-white" />
      </div>
    );
  }

  const flow: Step[] = adding
    ? ["child", ...(needsParental ? (["parental"] as const) : [])]
    : returning
      ? [...(needsParental ? (["parental"] as const) : []), "data"]
      : [
          "welcome",
          "who",
          ...(forOther ? (["child"] as const) : []),
          ...(needsParental ? (["parental"] as const) : []),
          "data",
          "first",
        ];
  const index = Math.max(0, flow.indexOf(step));
  const next = () => {
    const following = flow[index + 1];
    if (following) setStep(following);
    else finish();
  };
  const back = () => {
    if (index > 0) setStep(flow[index - 1]);
    else if (adding) void navigate({ to: "/app" });
  };

  const targets = () => ({
    targetMin: customTarget && targetsValid ? Number(targetMin) : DEFAULT_PROFILE.targetMin,
    targetMax: customTarget && targetsValid ? Number(targetMax) : DEFAULT_PROFILE.targetMax,
  });

  const parentalFields = () =>
    parentalConsent && needsParental
      ? {
          parentalConsentAt: new Date().toISOString(),
          parentalConsentName: (profile.caregiverName || draft.caregiverName).trim(),
          parentalConsentVersion: PARENTAL_CONSENT_VERSION,
        }
      : {};

  function finish(reading?: { glucoseValue: number; period: PeriodId }) {
    const now = new Date().toISOString();
    if (adding) {
      addCareProfile({
        kind: "child",
        name: draft.name,
        article: draft.article,
        birthDate: draft.birthDate,
        diabetesType: draft.diabetesType,
        ...targets(),
        healthRecord: { seenBlocks: [] },
        healthPrompt: { dismissals: 0 },
        ...parentalFields(),
        // Criança de 12 anos ou mais: o aceite LGPD da conta vale como consentimento.
        ...(needsParental ? {} : { parentalConsentAt: now, parentalConsentVersion: "lgpd-conta" }),
      });
      void navigate({ to: "/app", replace: true });
      return;
    }
    setProfile({
      ...profile,
      careFor: draft.careFor,
      kind: forOther ? "child" : "self",
      caregiverName: forOther ? draft.caregiverName : draft.name,
      name: draft.name,
      article: forOther ? draft.article : undefined,
      birthDate: draft.birthDate,
      diabetesType: draft.diabetesType,
      ...(returning ? {} : targets()),
      ...parentalFields(),
      ...(forOther && !needsParental && !profile.parentalConsentAt
        ? { parentalConsentAt: now, parentalConsentVersion: "lgpd-conta" }
        : {}),
      consentAt: now,
      onboardedAt: profile.onboardedAt ?? now,
    });
    if (returning) {
      void navigate({ to: "/app", replace: true });
      return;
    }
    // Depois do perfil salvo: a medição usa o perfil aberto e o nome de quem registrou.
    if (reading) {
      const at = new Date();
      const result = createMeasurement({
        date: formatDateKey(at),
        time: `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`,
        period: reading.period,
        glucoseValue: reading.glucoseValue,
        insulinUnits: 0,
      });
      if (result.counted) progressFarmPlantsAfterGlucoseRecord();
    }
    surface(Boolean(reading));
  }

  function surface(saved: boolean) {
    markJustOnboarded();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setArrival({ phase: "msg", saved });
    const go = () => void navigate({ to: "/app", replace: true });
    if (reduced) {
      timers.current.push(window.setTimeout(go, 1200));
      return;
    }
    timers.current.push(
      window.setTimeout(() => setArrival({ phase: "rise", saved }), 1300),
      window.setTimeout(go, 2100),
    );
  }

  const canBack = index > 0 || adding;
  const chip = (on: boolean) =>
    cn(
      "min-h-[52px] rounded-[14px] px-3 text-[15px] transition active:scale-[0.97]",
      on
        ? "bg-cta font-bold text-white"
        : "border border-[#E1D8CA] bg-card font-semibold text-foreground dark:border-border",
    );
  const input =
    "h-14 rounded-2xl border-2 border-primary bg-card px-[18px] text-[17px] font-semibold text-foreground outline-none focus:shadow-[0_0_0_5px_rgba(36,83,214,0.12)]";
  const subject = { name: draft.name || "a criança", article: draft.article };

  const targetCard = (
    <section className="flex flex-col gap-2.5 rounded-[20px] border border-border bg-card px-4 py-3.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold">
          {forOther ? `Meta de glicemia ${ofSubject(subject)}` : "Meta de glicemia"}
        </span>
        {!customTarget && (
          <button
            type="button"
            onClick={() => setCustomTarget(true)}
            className="flex min-h-9 items-center text-sm font-bold text-primary"
          >
            Ajustar
          </button>
        )}
      </div>
      {customTarget ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Mínima (mg/dL)">
              <input
                inputMode="numeric"
                value={targetMin}
                onChange={(event) => setTargetMin(event.target.value.replace(/\D/g, ""))}
                className="cozy-input"
              />
            </Field>
            <Field label="Máxima (mg/dL)">
              <input
                inputMode="numeric"
                value={targetMax}
                onChange={(event) => setTargetMax(event.target.value.replace(/\D/g, ""))}
                className="cozy-input"
              />
            </Field>
          </div>
          {!targetsValid && (
            <p className="text-xs font-bold text-destructive">
              Use valores entre {TARGET_LIMIT_MIN} e {TARGET_LIMIT_MAX} mg/dL, com a mínima menor
              que a máxima.
            </p>
          )}
        </>
      ) : (
        <p className="flex items-baseline gap-1.5">
          <b className="font-brand text-[28px] tracking-[-0.02em]">
            {DEFAULT_PROFILE.targetMin} – {DEFAULT_PROFILE.targetMax}
          </b>
          <span className="text-[13px] font-semibold text-muted-foreground">mg/dL</span>
        </p>
      )}
      <div
        aria-hidden
        className="h-2 rounded-full bg-[linear-gradient(90deg,#F2B38A_0%,#7FD3A0_18%,#7FD3A0_78%,#F6C27A_100%)]"
      />
      <p className="text-[13px] leading-relaxed text-muted-foreground">
        Um ponto de partida comum. Combine a meta com a equipe de saúde.
      </p>
    </section>
  );

  const birthField = (label: string) => (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-bold">{label}</span>
      <input
        type="date"
        max={localDateKey(new Date())}
        value={draft.birthDate ?? ""}
        onChange={(event) => {
          // Data impossível (ex.: 31/06) chega vazia; avisa em vez de travar o botão em silêncio.
          setBirthInvalid(event.target.validity.badInput);
          setDraft({ ...draft, birthDate: event.target.value || undefined });
        }}
        // De vazio para data impossível o valor segue "" e o onChange não dispara.
        onBlur={(event) => setBirthInvalid(event.target.validity.badInput)}
        aria-invalid={birthInvalid}
        className="cozy-input"
      />
      {birthInvalid && (
        <span role="alert" className="text-[13px] font-medium text-destructive">
          Essa data não existe. Confira o dia e o mês.
        </span>
      )}
    </label>
  );

  const header = (title: ReactNode, subtitle: string, icon?: ReactNode) => (
    <div className="flex items-center justify-between gap-2 pb-[22px] pt-2">
      <div className="animate-enter flex flex-col gap-2">
        <h1 className="font-brand text-[34px] font-extrabold leading-[1.02] tracking-[-0.03em] text-white">
          {title}
        </h1>
        <p className="text-[15px] text-white/80">{subtitle}</p>
      </div>
      {icon ?? <Tuna className="animate-swim h-12 w-24 shrink-0" />}
    </div>
  );

  const continueButton = (disabled: boolean, label = "Continuar") => (
    <button
      type="button"
      disabled={disabled}
      onClick={next}
      className="bg-cta mt-auto h-[58px] rounded-[18px] text-[17px] font-bold text-white transition active:scale-[0.97] disabled:opacity-50"
    >
      {label}
    </button>
  );

  return (
    <div
      // Sem cn(): o tailwind-merge trataria bg-ocean e bg-ocean-tide como conflito e tiraria um.
      className={`relative flex min-h-[100dvh] flex-col overflow-hidden bg-ocean bg-ocean-tide text-foreground transition-transform duration-[800ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
        arrival?.phase === "rise" ? "-translate-y-full" : ""
      }`}
    >
      <OceanAmbience />

      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-5">
        <div className="mb-2 flex h-11 items-center justify-between">
          {canBack ? (
            <button
              type="button"
              aria-label="Voltar"
              onClick={back}
              className="glass grid h-11 w-11 place-items-center rounded-full text-white active:scale-95"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={2.4} />
            </button>
          ) : (
            <span className="w-11" />
          )}
          {flow.length > 1 && (
            <div
              role="progressbar"
              aria-label="Progresso da entrada"
              aria-valuemin={1}
              aria-valuemax={flow.length}
              aria-valuenow={index + 1}
              aria-valuetext={`Tela ${index + 1} de ${flow.length}`}
              className="flex items-center gap-1.5"
            >
              {flow.map((item, i) => (
                <span
                  key={item}
                  className={cn(
                    "h-2 rounded-full transition-all duration-300",
                    i === index ? "w-6" : "w-2",
                    i <= index ? "bg-white" : "bg-white/35",
                  )}
                />
              ))}
            </div>
          )}
          <span className="w-11" />
        </div>

        {step === "welcome" && (
          <div key="welcome" className="flex flex-1 flex-col pb-7">
            <div className="flex flex-1 items-center justify-center">
              <div
                role="img"
                aria-label="Um atum nadando sem parar"
                className="ocean-glow animate-enter grid h-[300px] w-full max-w-[340px] place-items-center"
              >
                <Tuna className="animate-swim h-[125px] w-[250px]" />
              </div>
            </div>
            <div className="flex flex-col gap-3.5">
              <span
                className="glass animate-enter self-start rounded-full px-3.5 py-2 text-[13px] font-bold text-white"
                style={{ animationDelay: "0.1s" }}
              >
                Menos de 2 minutos
              </span>
              <h1
                className="animate-enter font-brand text-[44px] font-extrabold leading-none tracking-[-0.03em] text-white"
                style={{ animationDelay: "0.2s" }}
              >
                Sempre em
                <br />
                movimento.
              </h1>
              <p
                className="animate-enter text-[17px] leading-relaxed text-white/85"
                style={{ animationDelay: "0.3s" }}
              >
                O atum não pode parar de nadar. O cuidado com a glicemia também é contínuo, e a
                gente nada junto com você.
              </p>
              <button
                type="button"
                onClick={next}
                className="animate-enter mt-2.5 flex h-[60px] items-center justify-center gap-2.5 rounded-[20px] bg-white text-[17px] font-extrabold text-[#0B1E5B] shadow-[0_12px_30px_rgba(0,0,0,0.25)] transition active:scale-[0.97]"
                style={{ animationDelay: "0.4s" }}
              >
                Começar
                <ArrowRight className="h-5 w-5" strokeWidth={2.6} />
              </button>
              {authEnabled ? (
                <button
                  type="button"
                  onClick={() => void navigate({ to: "/login", search: { entrar: 1 } })}
                  className="animate-enter flex min-h-11 items-center justify-center text-[15px] font-bold text-white"
                  style={{ animationDelay: "0.5s" }}
                >
                  Já tenho conta
                </button>
              ) : (
                <span className="min-h-2" />
              )}
            </div>
          </div>
        )}

        {step === "who" && (
          <div key="who" className="flex flex-1 flex-col">
            {header(
              <>
                Conta um pouco
                <br />
                sobre você
              </>,
              "Assim o app fica com a sua cara.",
            )}
            <Sheet>
              <div className="flex flex-1 flex-col gap-5 px-5 pb-7 pt-[26px]">
                <fieldset className="animate-enter flex flex-col gap-2">
                  <legend className="mb-2 text-sm font-bold">Para quem é o NIVELO?</legend>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup">
                    {(Object.keys(CARE_FOR_LABELS) as CareFor[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={draft.careFor === key}
                        onClick={() => setDraft({ ...draft, careFor: key })}
                        className={chip(draft.careFor === key)}
                      >
                        {key === "other" ? "Para uma criança que eu cuido" : CARE_FOR_LABELS[key]}
                      </button>
                    ))}
                  </div>
                </fieldset>
                {forOther ? (
                  <label className="animate-enter flex flex-col gap-2">
                    <span className="text-sm font-bold">Como você se chama?</span>
                    <input
                      value={draft.caregiverName}
                      onChange={(event) =>
                        setDraft({ ...draft, caregiverName: event.target.value })
                      }
                      placeholder="Seu nome ou apelido"
                      autoComplete="given-name"
                      className={input}
                    />
                    <span className="text-[13px] text-muted-foreground">
                      Aparece como quem registrou cada medição.
                    </span>
                  </label>
                ) : draft.careFor === "self" ? (
                  <>
                    <label className="animate-enter flex flex-col gap-2">
                      <span className="text-sm font-bold">Como podemos te chamar?</span>
                      <input
                        value={draft.name}
                        onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                        placeholder="Seu nome ou apelido"
                        autoComplete="given-name"
                        className={input}
                      />
                    </label>
                    {targetCard}
                  </>
                ) : null}
                {continueButton(
                  !draft.careFor ||
                    (forOther ? !draft.caregiverName.trim() : customTarget && !targetsValid),
                )}
              </div>
            </Sheet>
          </div>
        )}

        {step === "child" && (
          <div key="child" className="flex flex-1 flex-col">
            {header(
              adding ? (
                <>
                  Novo perfil
                  <br />
                  de criança
                </>
              ) : (
                <>
                  Agora, sobre
                  <br />a criança
                </>
              ),
              "Cada criança tem o seu histórico e a sua meta.",
            )}
            <Sheet>
              <div className="flex flex-1 flex-col gap-5 px-5 pb-7 pt-[26px]">
                <label className="animate-enter flex flex-col gap-2">
                  <span className="text-sm font-bold">Qual o nome da criança?</span>
                  <input
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                    placeholder="Nome ou apelido"
                    autoComplete="off"
                    className={input}
                  />
                </label>
                <fieldset className="animate-enter flex flex-col gap-2">
                  <legend className="mb-2 text-sm font-bold">Como falamos dela ou dele?</legend>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup">
                    {ARTICLE_OPTIONS.map((option) => {
                      const on = (draft.article ?? "none") === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              article: option.id === "none" ? undefined : option.id,
                            })
                          }
                          className={chip(on)}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                  {draft.name.trim() && (
                    <span className="text-[13px] text-muted-foreground">
                      Vamos perguntar: “Como {withArticle(subject)} está hoje?”
                    </span>
                  )}
                </fieldset>
                {birthField("Data de nascimento")}
                {targetCard}
                {continueButton(
                  !draft.name.trim() || !draft.birthDate || (customTarget && !targetsValid),
                  !needsParental && adding ? "Criar perfil" : "Continuar",
                )}
              </div>
            </Sheet>
          </div>
        )}

        {step === "parental" && (
          <div key="parental" className="flex min-h-0 flex-1 flex-col">
            {header(
              <>
                Autorização
                <br />
                do responsável
              </>,
              "Exigida pela LGPD para crianças até 12 anos.",
              <span
                className="glass animate-enter grid h-[72px] w-[72px] shrink-0 place-items-center rounded-[22px] text-white"
                aria-hidden
              >
                <HeartHandshake className="h-8 w-8" strokeWidth={1.8} />
              </span>,
            )}
            <Sheet>
              <div className="flex flex-1 flex-col gap-3 px-5 pb-4 pt-5">
                <p className="text-sm leading-relaxed text-[#3D4659] dark:text-muted-foreground">
                  Como {withArticle(subject)} tem menos de 12 anos, a Lei Geral de Proteção de Dados
                  (art. 14) pede a autorização específica de um dos pais ou do responsável legal
                  para tratar os dados de saúde {pronounOf(draft.article)}.
                </p>
                <ul className="rounded-[20px] border border-border bg-card px-3.5 py-0.5">
                  <ConsentItem
                    icon={<LineChart className="h-[18px] w-[18px]" />}
                    tile="bg-secondary text-primary"
                    title="O que registramos"
                  >
                    As glicemias e as doses de insulina {ofSubject(subject)} que você informar, e a
                    ficha de saúde, se você quiser preencher.
                  </ConsentItem>
                  <ConsentItem
                    icon={<FileText className="h-[18px] w-[18px]" />}
                    tile="bg-success text-success-foreground"
                    title="Para quê"
                  >
                    Só para montar o diário e o relatório que você leva às consultas.
                  </ConsentItem>
                  <ConsentItem
                    icon={<RotateCcw className="h-[18px] w-[18px]" />}
                    tile="bg-muted text-muted-foreground"
                    title="Você pode desistir"
                  >
                    Dá para exportar ou excluir os dados {ofSubject(subject)} a qualquer momento, no
                    Perfil.
                  </ConsentItem>
                </ul>
              </div>
              <div className="sticky bottom-0 flex flex-col gap-3 border-t border-border bg-background px-5 pb-7 pt-3">
                <ConsentCheckbox checked={parentalConsent} onChange={setParentalConsent}>
                  Sou mãe, pai ou responsável legal por {draft.name.trim() || "essa criança"} e
                  autorizo o tratamento dos dados de saúde {pronounOf(draft.article)} para essas
                  finalidades.
                </ConsentCheckbox>
                <button
                  type="button"
                  disabled={!parentalConsent}
                  onClick={next}
                  className={cn(
                    "h-14 rounded-[18px] text-[17px] font-bold transition",
                    parentalConsent
                      ? "bg-cta text-white active:scale-[0.97]"
                      : "bg-[#E4DDD2] text-base text-muted-foreground dark:bg-muted",
                  )}
                >
                  {parentalConsent
                    ? adding
                      ? "Autorizar e criar perfil"
                      : "Autorizar e continuar"
                    : "Marque a autorização para continuar"}
                </button>
              </div>
            </Sheet>
          </div>
        )}

        {step === "data" && (
          <div key="data" className="flex min-h-0 flex-1 flex-col">
            {header(
              <>
                Seus dados
                <br />
                de saúde
              </>,
              returning
                ? "Atualizamos o app. Confira como cuidamos dos dados."
                : "Leia com atenção antes de continuar.",
              <span
                className="glass animate-enter grid h-[72px] w-[72px] shrink-0 place-items-center rounded-[22px] text-white"
                aria-hidden
              >
                <ShieldCheck className="h-8 w-8" strokeWidth={1.8} />
              </span>,
            )}
            <Sheet>
              <div className="flex flex-1 flex-col gap-3 px-5 pb-4 pt-5">
                <p className="text-sm leading-relaxed text-[#3D4659] dark:text-muted-foreground">
                  Para oferecer o diário de glicemia, o NIVELO precisa tratar informações de saúde.
                  Abaixo explicamos, de forma objetiva, como isso é feito.
                </p>
                <ul className="rounded-[20px] border border-border bg-card px-3.5 py-0.5">
                  <ConsentItem
                    icon={<LineChart className="h-[18px] w-[18px]" />}
                    tile="bg-secondary text-primary"
                    title="Dados coletados"
                  >
                    Registramos as glicemias e as doses de insulina informadas por você. O
                    preenchimento da ficha de saúde é opcional.
                  </ConsentItem>
                  <ConsentItem
                    icon={<FileText className="h-[18px] w-[18px]" />}
                    tile="bg-success text-success-foreground"
                    title="Finalidade"
                  >
                    As informações são utilizadas exclusivamente para compor o diário e gerar o
                    relatório para as consultas.
                  </ConsentItem>
                  <ConsentItem
                    icon={<Lock className="h-[18px] w-[18px]" />}
                    tile="bg-warning text-warning-foreground"
                    title="Armazenamento e segurança"
                  >
                    {authEnabled
                      ? "Os dados ficam neste aparelho e, quando você criar uma conta, também na nuvem, protegidos por autenticação. Não comercializamos suas informações."
                      : "Os dados ficam guardados neste aparelho. Não comercializamos suas informações."}
                  </ConsentItem>
                  <ConsentItem
                    icon={<Share2 className="h-[18px] w-[18px]" />}
                    tile="bg-secondary text-secondary-foreground"
                    title="Compartilhamento"
                  >
                    Os dados não são compartilhados com terceiros sem a sua autorização, por
                    exemplo, quando você envia o relatório ao médico.
                  </ConsentItem>
                  <ConsentItem
                    icon={<RotateCcw className="h-[18px] w-[18px]" />}
                    tile="bg-muted text-muted-foreground"
                    title="Seus direitos"
                  >
                    Você pode consultar, corrigir, exportar ou excluir os dados a qualquer momento,
                    no Perfil.
                  </ConsentItem>
                  {forOther && (
                    <ConsentItem
                      icon={<BellOff className="h-[18px] w-[18px]" />}
                      tile="bg-muted text-muted-foreground"
                      title="Lembrete não é alarme"
                    >
                      O NIVELO não monitora {withArticle(subject)}. Os lembretes avisam a hora de
                      medir, mas não acompanham a glicemia sozinhos.
                    </ConsentItem>
                  )}
                </ul>
                <div className="flex items-start gap-3 rounded-2xl bg-secondary p-3.5">
                  <Info className="mt-px h-5 w-5 shrink-0 text-secondary-foreground" />
                  <p className="text-[13px] leading-relaxed text-foreground">
                    <b>Aviso importante.</b> O NIVELO é uma ferramenta de registro e não é um
                    dispositivo médico. As informações exibidas não substituem a orientação da
                    equipe de saúde.
                  </p>
                </div>
              </div>
              <div className="sticky bottom-0 flex flex-col gap-3 border-t border-border bg-background px-5 pb-7 pt-3">
                <ConsentCheckbox checked={consent} onChange={setConsent}>
                  Declaro que li as informações acima e autorizo o tratamento dos dados de saúde
                  para as finalidades descritas.
                </ConsentCheckbox>
                <button
                  type="button"
                  disabled={!consent}
                  onClick={next}
                  className={cn(
                    "h-14 rounded-[18px] text-[17px] font-bold transition",
                    consent
                      ? "bg-cta text-white active:scale-[0.97]"
                      : "bg-[#E4DDD2] text-base text-muted-foreground dark:bg-muted",
                  )}
                >
                  {consent ? "Aceitar e continuar" : "Marque a declaração para continuar"}
                </button>
              </div>
            </Sheet>
          </div>
        )}

        {step === "first" && (
          <div key="first" className="flex flex-1 flex-col">
            {header(
              <>
                Primeiro
                <br />
                registro
              </>,
              forOther
                ? `A glicemia ${ofSubject(subject)} de agora ou a última medida.`
                : "A medição de agora ou a última que você fez.",
            )}
            <Sheet>
              <div className="flex flex-1 flex-col gap-5 px-5 pb-7 pt-[26px]">
                <label className="animate-enter flex flex-col gap-2">
                  <span className="text-sm font-bold">Glicemia</span>
                  <span className="flex items-end gap-2">
                    <input
                      inputMode="numeric"
                      autoComplete="off"
                      aria-describedby="first-unit"
                      value={glucose}
                      onChange={(event) =>
                        setGlucose(event.target.value.replace(/\D/g, "").slice(0, 3))
                      }
                      placeholder="000"
                      className={cn(
                        input,
                        "tabular h-[72px] w-40 text-center text-[40px] font-extrabold",
                      )}
                    />
                    <span
                      id="first-unit"
                      className="pb-3 text-[17px] font-bold text-muted-foreground"
                    >
                      mg/dL
                    </span>
                  </span>
                  {glucose !== "" && !glucoseOk && (
                    <span className="text-[13px] font-bold text-destructive">
                      Use um valor entre {GLUCOSE_MIN} e {GLUCOSE_MAX} mg/dL.
                    </span>
                  )}
                </label>
                <fieldset className="animate-enter flex flex-col gap-2">
                  <legend className="mb-2 text-sm font-bold">Período</legend>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup">
                    {periods.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={period === item.id}
                        onClick={() => setPeriod(item.id)}
                        className={cn(
                          chip(period === item.id),
                          "min-h-[48px] text-[13px] leading-tight",
                        )}
                      >
                        {item.shortLabel}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div className="mt-auto flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={!glucoseOk}
                    onClick={() => finish({ glucoseValue: Number(glucose), period })}
                    className="bg-cta h-[58px] rounded-[18px] text-[17px] font-bold text-white transition active:scale-[0.97] disabled:opacity-50"
                  >
                    Salvar registro
                  </button>
                  <button
                    type="button"
                    onClick={() => finish()}
                    className="min-h-11 rounded-xl text-[15px] font-bold text-muted-foreground"
                  >
                    Registrar depois
                  </button>
                </div>
              </div>
            </Sheet>
          </div>
        )}
      </div>

      {arrival && (
        <div
          aria-live="polite"
          className="fixed inset-0 z-20 grid place-items-center bg-ocean bg-ocean-tide px-8 text-center"
        >
          <div className="animate-enter flex flex-col items-center gap-3.5">
            <Tuna
              className={cn(
                "h-14 w-28 transition-transform duration-700",
                arrival.phase === "rise" && "-translate-y-10 translate-x-10 -rotate-12",
              )}
            />
            <p className="font-brand text-[30px] font-extrabold leading-[1.05] text-white">
              {forOther
                ? `Tudo pronto para cuidar ${ofSubject(subject)}`
                : draft.name.trim()
                  ? `Tudo pronto, ${draft.name.trim().split(" ")[0]}`
                  : "Tudo pronto"}
            </p>
            <p className="text-[15px] text-white/80">
              {arrival.saved ? "Primeiro registro salvo." : "Quando quiser, é só registrar."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function ConsentCheckbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-start gap-3 rounded-2xl border border-[#E1D8CA] bg-card p-3.5 text-left text-foreground transition active:scale-[0.98] dark:border-border"
    >
      {checked ? (
        <span className="bg-cta animate-pop grid h-[26px] w-[26px] shrink-0 place-items-center rounded-lg">
          <Check className="h-[15px] w-[15px] text-white" strokeWidth={3.5} />
        </span>
      ) : (
        <span className="h-[26px] w-[26px] shrink-0 rounded-lg border-2 border-[#9AA1B0]" />
      )}
      <span className="text-sm font-semibold leading-snug">{children}</span>
    </button>
  );
}

function Sheet({ children }: { children: ReactNode }) {
  return (
    <div className="animate-sheet -mx-5 flex flex-1 flex-col rounded-t-[32px] bg-background shadow-[0_-12px_40px_rgba(6,18,58,0.35)]">
      {children}
    </div>
  );
}

function ConsentItem({
  icon,
  tile,
  title,
  children,
}: {
  icon: ReactNode;
  tile: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="flex items-start gap-3 border-b border-[#F1EBE1] py-3 last:border-b-0 dark:border-border">
      <span
        className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-[11px]", tile)}
        aria-hidden
      >
        {icon}
      </span>
      <div className="flex flex-col gap-0.5">
        <b className="text-sm">{title}</b>
        <span className="text-[13px] leading-relaxed text-muted-foreground">{children}</span>
      </div>
    </li>
  );
}

function Tuna({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 100" className={className} aria-hidden>
      <g className="animate-tail">
        <path d="M48 50L22 24Q31 50 22 76Z" fill="#9EC0FF" />
      </g>
      <path
        d="M44 50C64 27 128 22 168 39C178 43 184 47 187 50C184 53 178 57 168 61C128 78 64 73 44 50Z"
        fill="#BCD4FF"
      />
      <path d="M46 52H187C184 54 178 57 168 61C128 78 64 73 46 52Z" fill="#FFFFFF" />
      <path d="M108 30L121 14L128 31Z" fill="#9EC0FF" />
      <circle cx="165" cy="45" r="4" fill="#06123A" />
    </svg>
  );
}

// Raios de luz, partículas e correnteza. Decoração pura; some com "reduzir movimento".
function OceanAmbience() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className="ocean-ray" style={{ left: "10%", width: 70 }} />
      <span
        className="ocean-ray"
        style={{ left: "38%", width: 110, animationDuration: "9s", animationDelay: "-3s" }}
      />
      <span
        className="ocean-ray"
        style={{ left: "74%", width: 60, animationDuration: "8s", animationDelay: "-5s" }}
      />
      {[
        { left: "8%", size: 4, duration: 14, delay: 0 },
        { left: "25%", size: 3, duration: 11, delay: -6 },
        { left: "46%", size: 5, duration: 17, delay: -2 },
        { left: "64%", size: 3, duration: 12, delay: -9 },
        { left: "85%", size: 4, duration: 15, delay: -4 },
      ].map((mote) => (
        <span
          key={mote.left}
          className="ocean-mote"
          style={{
            left: mote.left,
            width: mote.size,
            height: mote.size,
            animationDuration: `${mote.duration}s`,
            animationDelay: `${mote.delay}s`,
          }}
        />
      ))}
      {[
        { top: "36%", width: 80, duration: 2.6, delay: 0 },
        { top: "44%", width: 50, duration: 1.9, delay: -1 },
        { top: "51%", width: 90, duration: 3, delay: -1.8 },
      ].map((stream) => (
        <span
          key={stream.top}
          className="ocean-stream"
          style={{
            top: stream.top,
            width: stream.width,
            animationDuration: `${stream.duration}s`,
            animationDelay: `${stream.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
