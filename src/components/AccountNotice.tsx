import { Link } from "@tanstack/react-router";
import { CloudOff, X } from "lucide-react";
import { useEffect, useState } from "react";
import { authEnabled, useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import {
  ACCOUNT_PROMPT_CHANGED_EVENT,
  dismissAccountPrompt,
  getAccountPromptDismissals,
  shouldShowAccountPrompt,
} from "@/services/accountPrompt";
import { getMeasurements, MEASUREMENTS_CHANGED_EVENT } from "@/services/measurements";

/** Sem conta (com o Supabase configurado): os dados existem só neste aparelho. */
export function useLocalOnly() {
  const { user, loading } = useAuth();
  return authEnabled && !loading && !user;
}

/** Aviso fixo na home e no Perfil enquanto não houver conta. */
export function LocalOnlyNotice({ className }: { className?: string }) {
  const localOnly = useLocalOnly();
  if (!localOnly) return null;
  return (
    <section
      className={cn(
        "flex items-center gap-3 rounded-[20px] bg-secondary px-4 py-3 text-secondary-foreground",
        className,
      )}
    >
      <CloudOff className="h-5 w-5 shrink-0" aria-hidden />
      <p className="flex-1 text-sm font-medium leading-snug">
        Seus registros estão só neste celular.
      </p>
      <Link
        to="/login"
        search={{ modo: "criar" }}
        className="flex min-h-11 shrink-0 items-center text-sm font-bold underline underline-offset-4"
      >
        Criar conta
      </Link>
    </section>
  );
}

/** Convite no 3º registro; se fechado, volta no 7º. */
export function CreateAccountCard() {
  const localOnly = useLocalOnly();
  const [state, setState] = useState({ records: 0, dismissals: 0 });

  useEffect(() => {
    const refresh = () =>
      setState({ records: getMeasurements().length, dismissals: getAccountPromptDismissals() });
    refresh();
    window.addEventListener(MEASUREMENTS_CHANGED_EVENT, refresh);
    window.addEventListener(ACCOUNT_PROMPT_CHANGED_EVENT, refresh);
    return () => {
      window.removeEventListener(MEASUREMENTS_CHANGED_EVENT, refresh);
      window.removeEventListener(ACCOUNT_PROMPT_CHANGED_EVENT, refresh);
    };
  }, []);

  if (!localOnly || !shouldShowAccountPrompt(state.records, state.dismissals)) return null;

  return (
    <section className="relative flex flex-col gap-3 rounded-[22px] border border-border bg-card p-[18px]">
      <button
        type="button"
        onClick={dismissAccountPrompt}
        aria-label="Agora não"
        className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full text-muted-foreground"
      >
        <X className="h-5 w-5" />
      </button>
      <div className="flex flex-col gap-1 pr-10">
        <h2 className="text-[17px] font-bold">Guarde seus registros na sua conta</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Você já fez {state.records} registros. Com uma conta, eles ficam salvos mesmo se você
          trocar ou perder o celular. O que já está aqui vai junto.
        </p>
      </div>
      <Link
        to="/login"
        search={{ modo: "criar" }}
        className="flex min-h-12 items-center justify-center rounded-[14px] bg-primary px-4 text-[15px] font-bold text-primary-foreground active:scale-[0.98]"
      >
        Criar conta
      </Link>
    </section>
  );
}
