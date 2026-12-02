import { Link, useNavigate } from "@tanstack/react-router";
import { ClipboardList } from "lucide-react";
import { useEffect, useState } from "react";
import { CozyCard, PixelMascot } from "@/components/cozy";
import { GhostButton, PrimaryButton } from "@/components/formBits";
import { useProfile } from "@/hooks/useProfile";
import { localDateKey, shouldShowHealthPrompt } from "@/services/healthRecord";

// Convite para a ficha de saúde a partir do 2º dia de uso.
export function HealthPrompt() {
  const { profile, setProfile } = useProfile();
  const navigate = useNavigate();
  // Data local só no cliente, para não divergir do HTML do servidor.
  const [today, setToday] = useState<string | null>(null);
  const [mode, setMode] = useState<"fullscreen" | "card" | "none">("none");

  useEffect(() => setToday(localDateKey(new Date())), []);

  useEffect(() => {
    if (!today) return;
    // Calcula uma vez por abertura: gravar lastShown não deve fechar o convite na hora.
    setMode((current) =>
      current === "fullscreen"
        ? current
        : shouldShowHealthPrompt({
            onboardedAt: profile.onboardedAt,
            record: profile.healthRecord,
            prompt: profile.healthPrompt,
            today,
          }),
    );
  }, [today, profile.onboardedAt, profile.healthRecord, profile.healthPrompt]);

  useEffect(() => {
    if (mode === "fullscreen" && today && profile.healthPrompt.lastShown !== today) {
      setProfile({ ...profile, healthPrompt: { ...profile.healthPrompt, lastShown: today } });
    }
  }, [mode, today, profile, setProfile]);

  if (mode === "none") return null;

  if (mode === "card") {
    return (
      <Link to="/app/health" className="block">
        <CozyCard variant="sky" className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-card text-primary">
            <ClipboardList className="h-6 w-6" />
          </span>
          <span className="flex-1">
            <span className="block text-base font-bold">Complete sua ficha de saúde</span>
            <span className="block text-xs font-bold text-muted-foreground">
              Deixa seu relatório pro médico completo.
            </span>
          </span>
        </CozyCard>
      </Link>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="health-prompt-title"
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-4"
    >
      <CozyCard className="w-full max-w-md space-y-4 text-center">
        <div className="flex justify-center">
          <PixelMascot />
        </div>
        <h2 id="health-prompt-title" className="text-2xl font-black">
          Que tal completar sua ficha?
        </h2>
        <p className="text-sm font-bold text-muted-foreground">
          Agora que você já conhece a fazenda, que tal completar sua ficha de saúde? Leva uns 3
          minutos e deixa seu relatório pro médico completo.
        </p>
        <PrimaryButton onClick={() => void navigate({ to: "/app/health" })}>
          Completar agora
        </PrimaryButton>
        <GhostButton
          onClick={() => {
            setProfile({
              ...profile,
              healthPrompt: {
                ...profile.healthPrompt,
                dismissals: profile.healthPrompt.dismissals + 1,
              },
            });
            setMode("card");
          }}
        >
          Agora não
        </GhostButton>
      </CozyCard>
    </div>
  );
}
