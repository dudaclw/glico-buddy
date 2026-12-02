import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CozyCard, PixelMascot } from "@/components/cozy";
import { Choice, Field, GhostButton, PrimaryButton, StepBar } from "@/components/formBits";
import { useMeasurements } from "@/hooks/useMeasurements";
import { useProfile } from "@/hooks/useProfile";
import { authEnabled, useAuth } from "@/lib/auth";
import { localDateKey, TREATMENT_LABELS } from "@/services/healthRecord";
import {
  areValidTargets,
  DEFAULT_PROFILE,
  DIABETES_TYPES,
  TARGET_LIMIT_MAX,
  TARGET_LIMIT_MIN,
  type DiabetesType,
} from "@/services/profile";

export const Route = createFileRoute("/onboarding")({
  component: Onboarding,
});

const DIABETES_OPTIONS = Object.fromEntries(DIABETES_TYPES.map((t) => [t, t])) as Record<
  DiabetesType,
  string
>;
const TOTAL_STEPS = 4;

function Onboarding() {
  const { user, loading } = useAuth();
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

  // O perfil e as medições só chegam do aparelho depois da hidratação (no SSR estão vazios),
  // então o passo inicial é ajustado aqui e não no useState.
  useEffect(() => {
    if (returning) setStep((current) => (current === 0 ? 1 : current));
    // Recarregou no meio da entrada depois de aceitar: segue de "Sobre você".
    else if (profile.consentAt) setStep((current) => (current < 2 ? 2 : current));
  }, [returning, profile.consentAt]);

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
      <div className="grid min-h-screen place-items-center bg-farm">
        <PixelMascot />
      </div>
    );
  }

  const acceptConsent = () => {
    const now = new Date().toISOString();
    if (returning) {
      setProfile({ ...profile, consentAt: now, onboardedAt: profile.onboardedAt ?? now });
      void navigate({ to: "/app", replace: true });
      return;
    }
    setProfile({ ...profile, consentAt: now });
    setStep(2);
  };

  const finish = () => {
    setProfile({
      ...profile,
      targetMin: customTarget && targetsValid ? Number(targetMin) : DEFAULT_PROFILE.targetMin,
      targetMax: customTarget && targetsValid ? Number(targetMax) : DEFAULT_PROFILE.targetMax,
      onboardedAt: new Date().toISOString(),
    });
    void navigate({ to: "/app/new", replace: true });
  };

  const today = localDateKey(new Date());

  return (
    <div className="min-h-screen bg-farm px-4 pb-10 pt-10 text-foreground">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-48 bg-sky-pixels" />
      <main className="relative mx-auto max-w-md space-y-4">
        {!returning && <StepBar current={step + 1} total={TOTAL_STEPS} />}

        {step === 0 && (
          <CozyCard className="space-y-4 text-center">
            <div className="flex justify-center">
              <PixelMascot />
            </div>
            <h1 className="text-2xl font-black">Bem-vindo(a) ao Glico Buddy</h1>
            <p className="text-sm font-bold text-muted-foreground">
              Registre sua glicemia e cuide da sua fazenda. Cada registro faz as plantas crescerem.
            </p>
            <PrimaryButton onClick={() => setStep(1)}>Começar</PrimaryButton>
          </CozyCard>
        )}

        {step === 1 && (
          <CozyCard className="space-y-4">
            <h1 className="text-2xl font-black">Seus dados de saúde</h1>
            {returning && (
              <p className="text-sm font-bold text-muted-foreground">
                Atualizamos o app. Antes de continuar, confira como cuidamos dos seus dados.
              </p>
            )}
            <ul className="space-y-2 text-sm font-bold text-muted-foreground">
              <li>
                <strong className="text-foreground">O que guardamos:</strong> suas glicemias,
                insulina e, se você quiser, uma ficha de saúde.
              </li>
              <li>
                <strong className="text-foreground">Para quê:</strong> montar seu diário e o
                relatório que você leva ao médico.
              </li>
              <li>
                <strong className="text-foreground">Onde fica:</strong> na sua conta, protegida por
                login. Não vendemos nem compartilhamos.
              </li>
              <li>
                <strong className="text-foreground">Como desistir:</strong> no Perfil, em “Apagar
                ficha de saúde” ou “Excluir conta”, quando quiser.
              </li>
            </ul>
            <p className="rounded-2xl bg-secondary p-3 text-xs font-bold">
              O Glico Buddy não é dispositivo médico e não substitui sua equipe de saúde.
            </p>
            <label className="flex items-start gap-2 text-sm font-bold">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-0.5 h-5 w-5 accent-primary"
              />
              <span>Concordo com o uso dos meus dados de saúde para essas finalidades</span>
            </label>
            <PrimaryButton disabled={!consent} onClick={acceptConsent}>
              Continuar
            </PrimaryButton>
            {!returning && <GhostButton onClick={() => setStep(0)}>Voltar</GhostButton>}
          </CozyCard>
        )}

        {step === 2 && (
          <CozyCard className="space-y-4">
            <h1 className="text-2xl font-black">Sobre você</h1>
            <Field label="Nome">
              <input
                value={profile.name}
                onChange={(event) => setProfile({ ...profile, name: event.target.value })}
                placeholder="Como quer ser chamado(a)"
                className="cozy-input"
              />
            </Field>
            <Field label="Data de nascimento">
              <input
                type="date"
                max={today}
                value={profile.birthDate ?? ""}
                onChange={(event) =>
                  setProfile({ ...profile, birthDate: event.target.value || undefined })
                }
                className="cozy-input"
              />
            </Field>
            <Choice
              label="Tipo de diabetes"
              options={DIABETES_OPTIONS}
              value={profile.diabetesType}
              onChange={(diabetesType) => setProfile({ ...profile, diabetesType })}
            />
            <Choice
              label="Tratamento atual"
              options={TREATMENT_LABELS}
              value={profile.treatment}
              onChange={(treatment) => setProfile({ ...profile, treatment })}
            />
            <PrimaryButton onClick={() => setStep(3)}>Continuar</PrimaryButton>
            <GhostButton onClick={() => setStep(1)}>Voltar</GhostButton>
          </CozyCard>
        )}

        {step === 3 && (
          <CozyCard className="space-y-4">
            <h1 className="text-2xl font-black">Sua meta</h1>
            {!customTarget ? (
              <>
                <p className="text-sm font-bold text-muted-foreground">
                  Vamos usar a faixa mais comum:
                </p>
                <p className="text-3xl font-black text-primary">70 a 180 mg/dL</p>
                <button
                  type="button"
                  onClick={() => setCustomTarget(true)}
                  className="text-sm font-bold text-primary underline"
                >
                  Meu médico passou outra
                </button>
              </>
            ) : (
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
                    Use valores entre {TARGET_LIMIT_MIN} e {TARGET_LIMIT_MAX} mg/dL, com a mínima
                    menor que a máxima.
                  </p>
                )}
              </>
            )}
            <label className="flex items-center justify-between gap-3 rounded-2xl bg-secondary p-3 text-sm font-bold">
              <span>Quero lembretes das medições</span>
              <input
                type="checkbox"
                checked={profile.reminders}
                onChange={(event) => setProfile({ ...profile, reminders: event.target.checked })}
                className="h-5 w-5 accent-primary"
              />
            </label>
            <PrimaryButton disabled={customTarget && !targetsValid} onClick={finish}>
              Fazer meu primeiro registro
            </PrimaryButton>
            <GhostButton onClick={() => setStep(2)}>Voltar</GhostButton>
          </CozyCard>
        )}
      </main>
    </div>
  );
}
