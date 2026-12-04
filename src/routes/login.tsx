import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { CozyCard } from "@/components/cozy";
import { NiveloLogo } from "@/components/NiveloMark";
import { useProfile } from "@/hooks/useProfile";
import { supabase } from "@/integrations/supabase/client";
import { authEnabled, useAuth } from "@/lib/auth";

export const Route = createFileRoute("/login")({
  // Quem já usa o app sem conta chega aqui para criar uma; "?entrar=1" abre no "entrar".
  validateSearch: (search: Record<string, unknown>): Search =>
    search.entrar === 1 || search.entrar === "1" ? { entrar: 1 } : {},
  beforeLoad: () => {
    if (!authEnabled) throw redirect({ to: "/app" });
  },
  component: Login,
});

type Mode = "signin" | "signup";
type Search = { entrar?: 1 };

function translateError(message: string) {
  if (/invalid login credentials/i.test(message)) return "E-mail ou senha incorretos.";
  if (/already registered/i.test(message)) return "Este e-mail já tem conta. Entre com sua senha.";
  if (/email not confirmed/i.test(message)) return "Confirme seu e-mail pelo link que enviamos.";
  if (/password should be at least/i.test(message))
    return "A senha precisa ter pelo menos 6 caracteres.";
  if (/is invalid/i.test(message)) return "Este e-mail não parece válido.";
  if (/sending confirmation email/i.test(message))
    return "Não conseguimos enviar o e-mail de confirmação. Tente de novo mais tarde.";
  if (/rate limit/i.test(message)) return "Muitas tentativas. Espere um pouco e tente de novo.";
  return "Não deu certo. Confira os dados e tente de novo.";
}

function Login() {
  const { user, loading } = useAuth();
  const { entrar } = Route.useSearch();
  const { profile } = useProfile();
  // O perfil vem do aparelho: só existe no cliente (no SSR ainda não), então espera montar.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // O consentimento já foi dado no onboarding, antes do primeiro registro: não pede de novo.
  const consentGiven = mounted && Boolean(profile.consentAt);
  const usingLocally = mounted && Boolean(profile.onboardedAt);
  const [mode, setMode] = useState<Mode>(entrar ? "signin" : "signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const navigate = useNavigate();
  const loggedIn = !loading && Boolean(user);
  useEffect(() => {
    if (loggedIn) void navigate({ to: "/app", replace: true });
  }, [loggedIn, navigate]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setInfo("");
    if (mode === "signup" && !consentGiven && !consent) {
      setError("Para criar a conta, aceite o tratamento dos seus dados de saúde.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) setError(translateError(signInError.message));
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/app`,
            data: { health_data_consent_at: profile.consentAt ?? new Date().toISOString() },
          },
        });
        if (signUpError) setError(translateError(signUpError.message));
        else if (!data.session) setInfo("Conta criada! Abra o link que enviamos para seu e-mail.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-farm px-4 pt-16 text-foreground">
      <main className="relative mx-auto max-w-md space-y-4">
        <header className="flex items-center justify-between gap-4">
          <div>
            <NiveloLogo />
            <h1 className="mt-4 text-3xl font-bold">
              {mode === "signin" ? "Bem-vinda(o) de volta" : "Criar sua conta"}
            </h1>
            <p className="mt-1 text-sm font-bold text-muted-foreground">
              {mode === "signup" && usingLocally
                ? "Seus registros deste celular vão junto para a conta."
                : "A vida não para. Seu cuidado também não."}
            </p>
          </div>
        </header>

        <CozyCard>
          <form onSubmit={submit} className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-muted-foreground">E-mail</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="cozy-input"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-muted-foreground">Senha</span>
              <input
                type="password"
                required
                minLength={6}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="cozy-input"
              />
            </label>

            {mode === "signup" && !consentGiven && (
              <label className="flex items-start gap-2 text-xs font-bold text-muted-foreground">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-primary"
                />
                <span>
                  Autorizo o NIVELO a guardar minhas medições de glicemia e insulina, que são dados
                  de saúde, só para mostrar meu diário. Posso excluir a conta e os dados a qualquer
                  momento no Perfil.
                </span>
              </label>
            )}

            {error && <p className="text-sm font-bold text-destructive">{error}</p>}
            {info && <p className="text-sm font-bold text-primary">{info}</p>}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl border border-primary bg-primary px-4 py-3 text-base font-bold text-primary-foreground shadow-cozy active:scale-[0.99] disabled:opacity-60"
            >
              {busy ? "Aguarde..." : mode === "signin" ? "Entrar" : "Criar conta"}
            </button>
          </form>
        </CozyCard>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError("");
            setInfo("");
          }}
          className="w-full text-center text-sm font-bold text-primary underline"
        >
          {mode === "signin" ? "Ainda não tenho conta" : "Já tenho conta"}
        </button>
        {usingLocally && (
          <Link
            to="/app"
            className="flex min-h-11 items-center justify-center text-sm font-bold text-muted-foreground"
          >
            Continuar sem conta, só neste celular
          </Link>
        )}
      </main>
    </div>
  );
}
