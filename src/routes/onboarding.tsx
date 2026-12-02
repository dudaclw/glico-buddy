import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  FileText,
  Info,
  LineChart,
  Lock,
  RotateCcw,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { PixelMascot } from "@/components/cozy";
import { Field } from "@/components/formBits";
import { useMeasurements } from "@/hooks/useMeasurements";
import { useProfile } from "@/hooks/useProfile";
import { authEnabled, useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { localDateKey } from "@/services/healthRecord";
import {
  areValidTargets,
  CARE_FOR_LABELS,
  DEFAULT_PROFILE,
  DIABETES_TYPES,
  TARGET_LIMIT_MAX,
  TARGET_LIMIT_MIN,
} from "@/services/profile";

export const Route = createFileRoute("/onboarding")({
  component: Onboarding,
});

const TOTAL_STEPS = 3;

function Onboarding() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const { profile, setProfile } = useProfile();
  const { measurements } = useMeasurements();
  // Quem já registrava antes desta tela só precisa dar o consentimento.
  const returning = measurements.length > 0;
  const [step, setStep] = useState(0);
  const [consent, setConsent] = useState(false);
  const [customTarget, setCustomTarget] = useState(false);
  const [targetMin, setTargetMin] = useState(String(profile.targetMin));
  const [targetMax, setTargetMax] = useState(String(profile.targetMax));
  const targetsValid = areValidTargets(Number(targetMin), Number(targetMax));

  const mustLogin = authEnabled && !loading && !user;
  useEffect(() => {
    if (mustLogin) void navigate({ to: "/login", replace: true });
  }, [mustLogin, navigate]);

  // As medições só chegam do aparelho depois da hidratação (no SSR estão vazias),
  // então o passo inicial é ajustado aqui e não no useState.
  useEffect(() => {
    if (returning) setStep(2);
  }, [returning]);

  useEffect(() => {
    setTargetMin(String(profile.targetMin));
    setTargetMax(String(profile.targetMax));
    if (
      profile.targetMin !== DEFAULT_PROFILE.targetMin ||
      profile.targetMax !== DEFAULT_PROFILE.targetMax
    ) {
      setCustomTarget(true);
    }
  }, [profile.targetMin, profile.targetMax]);

  if (authEnabled && (loading || !user)) {
    return (
      <div className="grid min-h-screen place-items-center bg-ocean">
        <PixelMascot className="text-white" />
      </div>
    );
  }

  const finish = () => {
    const now = new Date().toISOString();
    const keepTargets = !returning && customTarget && targetsValid;
    setProfile({
      ...profile,
      targetMin: keepTargets
        ? Number(targetMin)
        : returning
          ? profile.targetMin
          : DEFAULT_PROFILE.targetMin,
      targetMax: keepTargets
        ? Number(targetMax)
        : returning
          ? profile.targetMax
          : DEFAULT_PROFILE.targetMax,
      consentAt: now,
      onboardedAt: profile.onboardedAt ?? now,
    });
    void navigate({ to: "/app", replace: true });
  };

  const canBack = step > 0 && !returning;
  // Quem cuida de alguém responde sobre a pessoa com diabetes.
  const forOther = profile.careFor === "other";
  const chip = (on: boolean) =>
    cn(
      "min-h-[52px] rounded-[14px] px-3 text-[15px] transition active:scale-[0.97]",
      on
        ? "bg-cta font-bold text-white"
        : "border border-[#E1D8CA] bg-card font-semibold text-foreground dark:border-border",
    );

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-ocean bg-ocean-tide text-foreground">
      <OceanAmbience />

      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-5">
        <div className="mb-2 flex h-11 items-center justify-between">
          {canBack ? (
            <button
              type="button"
              aria-label="Voltar"
              onClick={() => setStep(step - 1)}
              className="glass grid h-11 w-11 place-items-center rounded-full text-white active:scale-95"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={2.4} />
            </button>
          ) : (
            <span className="w-11" />
          )}
          {!returning && (
            <div
              role="progressbar"
              aria-label="Progresso da entrada"
              aria-valuemin={1}
              aria-valuemax={TOTAL_STEPS}
              aria-valuenow={step + 1}
              aria-valuetext={`Tela ${step + 1} de ${TOTAL_STEPS}`}
              className="flex items-center gap-1.5"
            >
              {Array.from({ length: TOTAL_STEPS }, (_, index) => (
                <span
                  key={index}
                  className={cn(
                    "h-2 rounded-full transition-all duration-300",
                    index === step ? "w-6" : "w-2",
                    index <= step ? "bg-white" : "bg-white/35",
                  )}
                />
              ))}
            </div>
          )}
          <span className="w-11" />
        </div>

        {step === 0 && (
          <div key="s0" className="flex flex-1 flex-col pb-7">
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
                3 telas · menos de 1 minuto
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
                onClick={() => setStep(1)}
                className="animate-enter mt-2.5 flex h-[60px] items-center justify-center gap-2.5 rounded-[20px] bg-white text-[17px] font-extrabold text-[#0B1E5B] shadow-[0_12px_30px_rgba(0,0,0,0.25)] transition active:scale-[0.97]"
                style={{ animationDelay: "0.4s" }}
              >
                Começar
                <ArrowRight className="h-5 w-5" strokeWidth={2.6} />
              </button>
              {authEnabled ? (
                <button
                  type="button"
                  onClick={() => void signOut()}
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

        {step === 1 && (
          <div key="s1" className="flex flex-1 flex-col">
            <div className="flex items-center justify-between gap-2 pb-[22px] pt-2">
              <div className="animate-enter flex flex-col gap-2">
                <h1 className="font-brand text-[34px] font-extrabold leading-[1.02] tracking-[-0.03em] text-white">
                  Conta um pouco
                  <br />
                  sobre você
                </h1>
                <p className="text-[15px] text-white/80">Assim o app fica com a sua cara.</p>
              </div>
              <Tuna className="animate-swim h-12 w-24 shrink-0" />
            </div>
            <Sheet>
              <div className="flex flex-1 flex-col gap-5 px-5 pb-7 pt-[26px]">
                <fieldset
                  className="animate-enter flex flex-col gap-2"
                  style={{ animationDelay: "0.05s" }}
                >
                  <legend className="mb-2 text-sm font-bold">Para quem é o NIVELO?</legend>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup">
                    {(Object.keys(CARE_FOR_LABELS) as Array<keyof typeof CARE_FOR_LABELS>).map(
                      (key) => (
                        <button
                          key={key}
                          type="button"
                          role="radio"
                          aria-checked={profile.careFor === key}
                          onClick={() => setProfile({ ...profile, careFor: key })}
                          className={chip(profile.careFor === key)}
                        >
                          {CARE_FOR_LABELS[key]}
                        </button>
                      ),
                    )}
                  </div>
                </fieldset>
                <label
                  className="animate-enter flex flex-col gap-2"
                  style={{ animationDelay: "0.1s" }}
                >
                  <span className="text-sm font-bold">
                    {forOther ? "Qual o nome de quem você cuida?" : "Como podemos te chamar?"}
                  </span>
                  <input
                    value={profile.name}
                    onChange={(event) => setProfile({ ...profile, name: event.target.value })}
                    placeholder={forOther ? "Nome ou apelido" : "Seu nome ou apelido"}
                    autoComplete={forOther ? "off" : "given-name"}
                    className="h-14 rounded-2xl border-2 border-primary bg-card px-[18px] text-[17px] font-semibold text-foreground outline-none focus:shadow-[0_0_0_5px_rgba(36,83,214,0.12)]"
                  />
                </label>
                <label
                  className="animate-enter flex flex-col gap-2"
                  style={{ animationDelay: "0.15s" }}
                >
                  <span className="text-sm font-bold">
                    {forOther ? "Data de nascimento dessa pessoa" : "Sua data de nascimento"}
                  </span>
                  <input
                    type="date"
                    max={localDateKey(new Date())}
                    value={profile.birthDate ?? ""}
                    onChange={(event) =>
                      setProfile({ ...profile, birthDate: event.target.value || undefined })
                    }
                    className="cozy-input"
                  />
                </label>
                <fieldset
                  className="animate-enter flex flex-col gap-2"
                  style={{ animationDelay: "0.2s" }}
                >
                  <legend className="mb-2 text-sm font-bold">
                    {forOther ? "Tipo de diabetes dessa pessoa" : "Tipo de diabetes"}
                  </legend>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup">
                    {DIABETES_TYPES.map((type) => {
                      const on = profile.diabetesType === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => setProfile({ ...profile, diabetesType: type })}
                          className={chip(on)}
                        >
                          {type}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                <section
                  className="animate-enter flex flex-col gap-2.5 rounded-[20px] border border-border bg-card px-4 py-3.5"
                  style={{ animationDelay: "0.3s" }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">Meta de glicemia</span>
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
                            onChange={(event) =>
                              setTargetMin(event.target.value.replace(/\D/g, ""))
                            }
                            className="cozy-input"
                          />
                        </Field>
                        <Field label="Máxima (mg/dL)">
                          <input
                            inputMode="numeric"
                            value={targetMax}
                            onChange={(event) =>
                              setTargetMax(event.target.value.replace(/\D/g, ""))
                            }
                            className="cozy-input"
                          />
                        </Field>
                      </div>
                      {!targetsValid && (
                        <p className="text-xs font-bold text-destructive">
                          Use valores entre {TARGET_LIMIT_MIN} e {TARGET_LIMIT_MAX} mg/dL, com a
                          mínima menor que a máxima.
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
                    Um ponto de partida comum. Combine a sua com a equipe de saúde.
                  </p>
                </section>
                <button
                  type="button"
                  disabled={customTarget && !targetsValid}
                  onClick={() => setStep(2)}
                  className="bg-cta mt-auto h-[58px] rounded-[18px] text-[17px] font-bold text-white transition active:scale-[0.97] disabled:opacity-50"
                >
                  Continuar
                </button>
              </div>
            </Sheet>
          </div>
        )}

        {step === 2 && (
          <div key="s2" className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-2 pb-[18px] pt-1">
              <div className="animate-enter flex flex-col gap-2">
                <h1 className="font-brand text-[32px] font-extrabold leading-[1.02] tracking-[-0.03em] text-white">
                  Seus dados
                  <br />
                  de saúde
                </h1>
                <p className="text-sm text-white/80">
                  {returning
                    ? "Atualizamos o app. Confira como cuidamos dos seus dados."
                    : "Leia com atenção antes de continuar."}
                </p>
              </div>
              <span
                className="glass animate-enter grid h-[72px] w-[72px] shrink-0 place-items-center rounded-[22px] text-white"
                style={{ animationDelay: "0.1s" }}
                aria-hidden
              >
                <ShieldCheck className="h-8 w-8" strokeWidth={1.8} />
              </span>
            </div>
            <Sheet>
              <div className="flex flex-1 flex-col gap-3 px-5 pb-4 pt-5">
                <p
                  className="animate-enter text-sm leading-relaxed text-[#3D4659] dark:text-muted-foreground"
                  style={{ animationDelay: "0.1s" }}
                >
                  Para oferecer o diário de glicemia, o NIVELO precisa tratar informações sobre a
                  sua saúde. Abaixo explicamos, de forma objetiva, como isso é feito.
                </p>
                <ul
                  className="animate-enter rounded-[20px] border border-border bg-card px-3.5 py-0.5"
                  style={{ animationDelay: "0.2s" }}
                >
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
                    tile="bg-[#E6F1EA] text-[#1F6B40] dark:bg-[#15291f] dark:text-[#8fd6a5]"
                    title="Finalidade"
                  >
                    As informações são utilizadas exclusivamente para compor o seu diário e gerar o
                    relatório para as consultas.
                  </ConsentItem>
                  <ConsentItem
                    icon={<Lock className="h-[18px] w-[18px]" />}
                    tile="bg-[#FFF4E5] text-[#8A4A06] dark:bg-[#2b1d10] dark:text-[#f2b27a]"
                    title="Armazenamento e segurança"
                  >
                    {authEnabled
                      ? "Os dados ficam vinculados à sua conta e protegidos por autenticação. Não comercializamos suas informações."
                      : "Os dados ficam guardados neste aparelho. Não comercializamos suas informações."}
                  </ConsentItem>
                  <ConsentItem
                    icon={<Share2 className="h-[18px] w-[18px]" />}
                    tile="bg-[#EEF0FF] text-[#4B4FC9] dark:bg-secondary dark:text-secondary-foreground"
                    title="Compartilhamento"
                  >
                    Seus dados não são compartilhados com terceiros sem a sua autorização, por
                    exemplo, quando você envia o relatório ao seu médico.
                  </ConsentItem>
                  <ConsentItem
                    icon={<RotateCcw className="h-[18px] w-[18px]" />}
                    tile="bg-muted text-muted-foreground"
                    title="Seus direitos"
                  >
                    Você pode consultar, corrigir, exportar ou excluir seus dados a qualquer
                    momento, no Perfil.
                  </ConsentItem>
                </ul>
                <div
                  className="animate-enter flex items-start gap-3 rounded-2xl bg-secondary p-3.5"
                  style={{ animationDelay: "0.3s" }}
                >
                  <Info className="mt-px h-5 w-5 shrink-0 text-secondary-foreground" />
                  <p className="text-[13px] leading-relaxed text-foreground">
                    <b>Aviso importante.</b> O NIVELO é uma ferramenta de registro e não é um
                    dispositivo médico. As informações exibidas não substituem a orientação da sua
                    equipe de saúde.
                  </p>
                </div>
              </div>
              <div className="sticky bottom-0 flex flex-col gap-3 border-t border-border bg-background px-5 pb-7 pt-3">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={consent}
                  onClick={() => setConsent(!consent)}
                  className="flex items-start gap-3 rounded-2xl border border-[#E1D8CA] bg-card p-3.5 text-left text-foreground transition active:scale-[0.98] dark:border-border"
                >
                  {consent ? (
                    <span className="bg-cta animate-pop grid h-[26px] w-[26px] shrink-0 place-items-center rounded-lg">
                      <Check className="h-[15px] w-[15px] text-white" strokeWidth={3.5} />
                    </span>
                  ) : (
                    <span className="h-[26px] w-[26px] shrink-0 rounded-lg border-2 border-[#9AA1B0]" />
                  )}
                  <span className="text-sm font-semibold leading-snug">
                    Declaro que li as informações acima e autorizo o tratamento dos meus dados de
                    saúde para as finalidades descritas.
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!consent}
                  onClick={finish}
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
      </div>
    </div>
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
