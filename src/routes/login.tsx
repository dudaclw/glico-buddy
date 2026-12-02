import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { CozyCard, PixelMascot } from "@/components/cozy";
import { supabase } from "@/integrations/supabase/client";
import { authEnabled, useAuth } from "@/lib/auth";

export const Route = createFileRoute("/login")({
  beforeLoad: () => {
    if (!authEnabled) throw redirect({ to: "/app" });
  },
  component: Login,
});

type Mode = "signin" | "signup";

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
  const [mode, setMode] = useState<Mode>("signin");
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
    if (mode === "signup" && !consent) {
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
            data: { health_data_consent_at: new Date().toISOString() },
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
    <div className="min-h-screen bg-farm px-4 pt-16 text-[#4a3828]">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-48 bg-sky-pixels" />
      <main className="relative mx-auto max-w-md space-y-4">
        <header className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-black uppercase tracking-wide text-[#5e8e57]">Glico Buddy</p>
            <h1 className="text-3xl font-black">
              {mode === "signin" ? "Bem-vinda(o) de volta" : "Criar sua fazenda"}
            </h1>
            <p className="mt-1 text-sm font-bold text-[#7c6242]">
              Seu diário fica salvo na nuvem e aparece em qualquer aparelho.
            </p>
          </div>
          <PixelMascot className="scale-90" />
        </header>

        <CozyCard>
          <form onSubmit={submit} className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs font-black uppercase tracking-wide text-[#7c6242]">
                E-mail
              </span>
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
              <span className="mb-1 block text-xs font-black uppercase tracking-wide text-[#7c6242]">
                Senha
              </span>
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

            {mode === "signup" && (
              <label className="flex items-start gap-2 text-xs font-bold text-[#7c6242]">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#5e8e57]"
                />
                <span>
                  Autorizo o Glico Buddy a guardar minhas medições de glicemia e insulina, que são
                  dados de saúde, só para mostrar meu diário. Posso excluir a conta e os dados a
                  qualquer momento no Perfil.
                </span>
              </label>
            )}

            {error && <p className="text-sm font-bold text-[#b4532a]">{error}</p>}
            {info && <p className="text-sm font-bold text-[#4d7d38]">{info}</p>}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl border-2 border-[#5e8e57] bg-[#7CC576] px-4 py-3 text-base font-black text-[#1f3d17] shadow-cozy active:scale-[0.99] disabled:opacity-60"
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
          className="w-full text-center text-sm font-black text-[#5e8e57] underline"
        >
          {mode === "signin" ? "Ainda não tenho conta" : "Já tenho conta"}
        </button>
      </main>
    </div>
  );
}
