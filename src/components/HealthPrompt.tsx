import { Link, useNavigate } from "@tanstack/react-router";
import { ClipboardList } from "lucide-react";
import { useEffect, useState } from "react";
import { CozyCard, PixelMascot } from "@/components/cozy";
import { GhostButton, PrimaryButton } from "@/components/formBits";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useMeasurements } from "@/hooks/useMeasurements";
import { useProfile } from "@/hooks/useProfile";
import { isActivated } from "@/services/activation";
import { localDateKey, shouldShowHealthPrompt } from "@/services/healthRecord";

// Convite para a ficha de saúde depois da ativação (registros em 3 dias diferentes).
export function HealthPrompt() {
  const { profile, setProfile } = useProfile();
  const navigate = useNavigate();
  const { measurements } = useMeasurements();
  const activated = isActivated(measurements.map((item) => item.date));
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
            activated,
            onboardedAt: profile.onboardedAt,
            record: profile.healthRecord,
            prompt: profile.healthPrompt,
            today,
          }),
    );
  }, [today, activated, profile.onboardedAt, profile.healthRecord, profile.healthPrompt]);

  useEffect(() => {
    if (mode === "fullscreen" && today && profile.healthPrompt.lastShown !== today) {
      setProfile({ ...profile, healthPrompt: { ...profile.healthPrompt, lastShown: today } });
    }
  }, [mode, today, profile, setProfile]);

  if (mode === "none") return null;

  // "Agora não", Esc, clique fora ou o X: conta como recusa e vira o cartão discreto.
  const dismiss = () => {
    setProfile({
      ...profile,
      healthPrompt: {
        ...profile.healthPrompt,
        dismissals: profile.healthPrompt.dismissals + 1,
      },
    });
    setMode("card");
  };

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

  // Radix cuida do foco, do Esc e de travar o conteúdo atrás.
  return (
    <Dialog open onOpenChange={(open) => !open && dismiss()}>
      <DialogContent className="max-w-[calc(100%-2rem)] rounded-[1.25rem] border-border bg-card sm:max-w-md">
        <div className="space-y-4 text-center">
          <div className="flex justify-center">
            <PixelMascot />
          </div>
          <DialogTitle className="text-2xl font-black">Que tal completar sua ficha?</DialogTitle>
          <DialogDescription className="text-sm font-bold text-muted-foreground">
            Agora que você já conhece a fazenda, que tal completar sua ficha de saúde? Leva uns 3
            minutos e deixa seu relatório pro médico completo.
          </DialogDescription>
          <PrimaryButton onClick={() => void navigate({ to: "/app/health" })}>
            Completar agora
          </PrimaryButton>
          <GhostButton onClick={dismiss}>Agora não</GhostButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}
