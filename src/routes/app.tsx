import { createFileRoute, Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Sprout } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { SurfaceTransition } from "@/components/SurfaceTransition";
import { PixelMascot } from "@/components/cozy";
import { useProfile } from "@/hooks/useProfile";
import { authEnabled, useAuth } from "@/lib/auth";
import { hasPulledFor } from "@/services/cloudSync";
import { isCaregiverView, isUnderChildAge, PARENTAL_CONSENT_VERSION } from "@/services/profile";

export const Route = createFileRoute("/app")({
  component: AppLayout,
});

function AppLayout() {
  const location = useLocation();
  // Na tela inicial o card da fazenda já tem o atalho, e o botão cobriria o ATP.
  // No perfil o cabeçalho de oceano ocupa o topo inteiro.
  const showFarmButton = !["/app/farm", "/app", "/app/", "/app/profile"].includes(
    location.pathname,
  );
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { profile } = useProfile();
  // A conta é opcional: sem sessão, o app usa só os dados do aparelho.
  // Com conta, só decide depois de baixar o perfil; num aparelho novo o perfil local
  // ainda está vazio e mandaria quem já fez a entrada para ela de novo.
  const profileReady = !authEnabled || (!loading && (!user || hasPulledFor(user.id)));
  // Criança de até 12 anos sem o consentimento parental desta versão (LGPD art. 14).
  const needsParentalConsent =
    isCaregiverView(profile) &&
    isUnderChildAge(profile.birthDate) &&
    profile.parentalConsentVersion !== PARENTAL_CONSENT_VERSION;
  const mustOnboard =
    profileReady && (!profile.consentAt || !profile.onboardedAt || needsParentalConsent);

  // Redireciona uma vez só. <Navigate> dispara de novo a cada render e entra em laço,
  // porque useLocation re-renderiza este layout durante a navegação.
  useEffect(() => {
    if (mustOnboard) void navigate({ to: "/onboarding", replace: true });
  }, [mustOnboard, navigate]);

  // A sessão fica no aparelho, então a checagem é no cliente (no SSR, loading é true).
  if (authEnabled && loading) {
    return (
      <div className="grid min-h-screen place-content-center justify-items-center gap-3 bg-farm">
        <PixelMascot className="h-14 animate-bounce-soft" />
        <p className="text-sm font-medium text-muted-foreground">Continue em movimento!</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-28 text-foreground">
      {showFarmButton && (
        <Link
          to="/app/farm"
          className="fixed right-4 top-4 z-30 grid h-12 w-12 place-items-center rounded-full border border-border bg-card text-primary shadow-cozy active:scale-95"
          aria-label="Abrir Fazenda da Saúde"
        >
          <Sprout className="h-6 w-6" strokeWidth={2.2} />
        </Link>
      )}
      <main
        className={`relative mx-auto min-h-screen max-w-md px-5 ${showFarmButton ? "pt-16" : "pt-7"}`}
      >
        <Outlet />
      </main>
      <BottomNav />
      <SurfaceTransition />
    </div>
  );
}
