import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { clearLocalData, flushSync, startSync, stopSync } from "@/services/cloudSync";

// Sem as variáveis do Supabase o app roda no modo local, sem login (como no protótipo).
export const authEnabled = Boolean(
  import.meta.env.VITE_SUPABASE_URL &&
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY),
);

type AuthCtx = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({
  user: null,
  session: null,
  loading: true,
  signOut: async () => {},
  deleteAccount: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(authEnabled);

  useEffect(() => {
    if (!authEnabled) return;

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    void startSync(userId);
    return () => stopSync();
  }, [userId]);

  const signOut = async () => {
    await flushSync();
    stopSync();
    await supabase.auth.signOut();
    // Os dados ficam na nuvem; tirar do aparelho protege quem divide o celular.
    clearLocalData();
  };

  const deleteAccount = async () => {
    stopSync();
    const { error } = await supabase.rpc("delete_my_account");
    if (error) {
      if (userId) void startSync(userId);
      throw error;
    }
    await supabase.auth.signOut({ scope: "local" });
    clearLocalData();
  };

  return (
    <Ctx.Provider value={{ user: session?.user ?? null, session, loading, signOut, deleteAccount }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  return useContext(Ctx);
}
