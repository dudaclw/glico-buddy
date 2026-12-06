import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import appCss from "../styles.css?url";
import { Toaster } from "../components/ui/sonner";
import { useEffect } from "react";
import { useProfile } from "@/hooks/useProfile";
import { useTheme } from "@/hooks/useTheme";
import { AuthProvider } from "@/lib/auth";
import { isCaregiverView } from "@/services/profile";

const THEME_INIT_SCRIPT = `
(() => {
  const root = document.documentElement;
  let theme = "light";

  try {
    const saved = localStorage.getItem("theme");
    const choice = saved === "dark" || saved === "system" ? saved : "light";
    localStorage.setItem("theme", choice);
    theme =
      choice === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : choice;
  } catch {}

  root.classList.remove("light", "dark");
  root.classList.add(theme);

  // Perfil de criança aberto usa o tema Acolhedor (design system NIVELO).
  try {
    const care = JSON.parse(localStorage.getItem("glicotrack_care_profiles") || "{}");
    const profiles = Array.isArray(care.profiles) ? care.profiles : [];
    const active = profiles.find((p) => p.id === care.activeId) || profiles[0];
    root.classList.toggle("acolhedor", Boolean(active && active.kind === "child"));
  } catch {}
  root.style.colorScheme = theme === "dark" ? "dark" : "only light";

  const colorScheme = document.querySelector('meta[name="color-scheme"]');
  const supportedSchemes = document.querySelector('meta[name="supported-color-schemes"]');
  const themeColor = document.querySelector('meta[name="theme-color"]');

  if (colorScheme) colorScheme.content = theme === "dark" ? "dark" : "only light";
  if (supportedSchemes) supportedSchemes.content = theme === "dark" ? "dark" : "light";
  if (themeColor) themeColor.content = theme === "dark" ? "#07142A" : "#FBF7F1";
})();
`;

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-cute"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">Algo deu errado</h1>
        <p className="mt-2 text-sm text-muted-foreground">Tente novamente em alguns instantes.</p>
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="mt-6 rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-cute"
        >
          Tentar novamente
        </button>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "color-scheme", content: "only light" },
      { name: "supported-color-schemes", content: "light" },
      { name: "theme-color", content: "#FBF7F1" },
      { title: "NIVELO — A vida não para. Seu cuidado também não." },
      {
        name: "description",
        content: "Acompanhe glicemia e indicadores do dia a dia. Cada nível conta.",
      },
      { property: "og:title", content: "NIVELO" },
      { property: "og:description", content: "A vida não para. Seu cuidado também não." },
      { property: "og:type", content: "website" },
      // Nome embaixo do ícone na tela inicial (sem isso o iOS usa o título inteiro).
      { name: "apple-mobile-web-app-title", content: "NIVELO" },
      { name: "application-name", content: "NIVELO" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/icon-192.png", type: "image/png", sizes: "192x192" },
      // iPhone: "Adicionar à Tela de Início" usa este ícone; sem ele o Safari tira um print da página.
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className="light" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="light" suppressHydrationWarning>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useTheme();
  const { profile } = useProfile();
  const acolhedor = isCaregiverView(profile);
  useEffect(() => {
    document.documentElement.classList.toggle("acolhedor", acolhedor);
  }, [acolhedor]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Outlet />
      </AuthProvider>
      <Toaster position="top-center" richColors />
    </QueryClientProvider>
  );
}
