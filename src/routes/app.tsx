import { createFileRoute, Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Sprout } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { PixelMascot } from "@/components/cozy";
import { useProfile } from "@/hooks/useProfile";
import { authEnabled, useAuth } from "@/lib/auth";
import { hasPulledFor } from "@/services/cloudSync";

export const Route = createFileRoute("/app")({
  component: AppLayout,
});

function AppLayout() {
  const location = useLocation();
  const showFarmButton = location.pathname !== "/app/farm";
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { profile } = useProfile();
  const mustLogin = authEnabled && !loading && !user;
  // Só decide depois de baixar o perfil da conta; num aparelho novo o perfil local
  // ainda está vazio e mandaria quem já fez a entrada para ela de novo.
  const profileReady = !authEnabled || (user ? hasPulledFor(user.id) : false);
  const mustOnboard = profileReady && (!profile.consentAt || !profile.onboardedAt);

  // Redireciona uma vez só. <Navigate> dispara de novo a cada render e entra em laço,
  // porque useLocation re-renderiza este layout durante a navegação.
  useEffect(() => {
    if (mustLogin) void navigate({ to: "/login", replace: true });
    else if (mustOnboard) void navigate({ to: "/onboarding", replace: true });
  }, [mustLogin, mustOnboard, navigate]);

  // A sessão fica no aparelho, então a checagem é no cliente (no SSR, loading é true).
  if (authEnabled && (loading || !user)) {
    return (
      <div className="grid min-h-screen place-items-center bg-farm">
        <PixelMascot />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-farm pb-28 text-[#4a3828]">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-48 bg-sky-pixels" />
      {showFarmButton && (
        <Link
          to="/app/farm"
          className="fixed right-4 top-4 z-30 grid h-12 w-12 place-items-center rounded-2xl border-2 border-[#8b613b] bg-[#F7D66B] text-[#5f3f23] shadow-cozy active:scale-95"
          aria-label="Abrir Fazenda da Saúde"
        >
          <Sprout className="h-6 w-6" strokeWidth={3} />
        </Link>
      )}
      <main className="relative mx-auto min-h-screen max-w-md px-4 pt-16">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
