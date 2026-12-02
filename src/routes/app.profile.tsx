import { createFileRoute } from "@tanstack/react-router";
import { Bell, LogOut, Moon, Palette, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { CozyCard, PixelMascot } from "@/components/cozy";
import { HealthRecordCard } from "@/components/HealthRecordCard";
import { useProfile } from "@/hooks/useProfile";
import { useTheme } from "@/hooks/useTheme";
import { authEnabled, useAuth } from "@/lib/auth";
import {
  areValidTargets,
  DEFAULT_FARM_NAME,
  DIABETES_TYPES,
  TARGET_LIMIT_MAX,
  TARGET_LIMIT_MIN,
  type DiabetesType,
} from "@/services/profile";

export const Route = createFileRoute("/app/profile")({
  component: Profile,
});

function Profile() {
  const { profile, setProfile } = useProfile();
  // As metas ficam como texto enquanto a pessoa digita e só são salvas ao sair do campo.
  const [targetMin, setTargetMin] = useState(String(profile.targetMin));
  const [targetMax, setTargetMax] = useState(String(profile.targetMax));
  const targetsValid = areValidTargets(Number(targetMin), Number(targetMax));

  useEffect(() => {
    setTargetMin(String(profile.targetMin));
    setTargetMax(String(profile.targetMax));
  }, [profile.targetMin, profile.targetMax]);

  const commitTargets = () => {
    if (targetsValid) {
      setProfile({ ...profile, targetMin: Number(targetMin), targetMax: Number(targetMax) });
    }
  };
  const { theme, setTheme } = useTheme();

  return (
    <div className="space-y-4 pt-2">
      <header className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-primary">Perfil</p>
          <h1 className="text-3xl font-bold text-foreground">Minha fazenda</h1>
          <p className="mt-1 text-sm font-bold text-muted-foreground">
            Ajustes simples para seu diário.
          </p>
        </div>
        <PixelMascot className="scale-90" />
      </header>

      <CozyCard>
        <div className="mb-4 flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-muted-foreground">
            <UserRound className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-lg font-bold">Dados do jogador</h2>
            <p className="text-xs font-bold text-muted-foreground">Informações locais do diário</p>
          </div>
        </div>

        <div className="space-y-3">
          <Field label="Nome">
            <input
              value={profile.name}
              onChange={(event) => setProfile({ ...profile, name: event.target.value })}
              placeholder="Seu nome"
              className="cozy-input"
            />
          </Field>
          <Field label="Nome da fazenda">
            <input
              value={profile.farmName === DEFAULT_FARM_NAME ? "" : profile.farmName}
              onChange={(event) =>
                setProfile({
                  ...profile,
                  farmName: event.target.value,
                })
              }
              placeholder={DEFAULT_FARM_NAME}
              className="cozy-input"
            />
          </Field>
          <Field label="Tipo de diabetes">
            <select
              value={profile.diabetesType}
              onChange={(event) =>
                setProfile({ ...profile, diabetesType: event.target.value as DiabetesType })
              }
              className="cozy-input"
            >
              {DIABETES_TYPES.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Meta mín.">
              <input
                inputMode="numeric"
                value={targetMin}
                onChange={(event) => setTargetMin(event.target.value.replace(/\D/g, ""))}
                onBlur={commitTargets}
                className="cozy-input"
              />
            </Field>
            <Field label="Meta máx.">
              <input
                inputMode="numeric"
                value={targetMax}
                onChange={(event) => setTargetMax(event.target.value.replace(/\D/g, ""))}
                onBlur={commitTargets}
                className="cozy-input"
              />
            </Field>
          </div>
          <p
            className={`text-xs font-bold ${targetsValid ? "text-muted-foreground" : "text-destructive"}`}
          >
            {targetsValid
              ? "Defina as metas com sua equipe de saúde. Elas mudam só as cores e o gráfico."
              : `Use valores entre ${TARGET_LIMIT_MIN} e ${TARGET_LIMIT_MAX} mg/dL, com a mínima menor que a máxima.`}
          </p>
        </div>
      </CozyCard>

      <CozyCard variant="grass">
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-foreground">
          <Palette className="h-5 w-5" />
          Configurações visuais
        </h2>
        <SettingRow
          icon={<Bell className="h-5 w-5" />}
          label="Lembretes visuais"
          helper="Missões aparecem no início"
          active={profile.reminders}
          onClick={() => setProfile({ ...profile, reminders: !profile.reminders })}
        />
        <SettingRow
          icon={<Moon className="h-5 w-5" />}
          label="Contraste noturno"
          helper="Alterna entre tema claro e escuro"
          active={theme === "dark"}
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        />
      </CozyCard>

      <HealthRecordCard />

      {authEnabled && <AccountCard />}

      <CozyCard variant="sky">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-success text-foreground">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div className="flex-1">
            <h2 className="text-base font-bold">Aviso importante</h2>
            <p className="text-xs font-bold text-muted-foreground">
              O NIVELO é um diário pessoal, não um dispositivo médico. Ele não dá orientação clínica
              nem calcula doses. Decisões sobre o tratamento são com sua equipe de saúde. Em caso de
              hipoglicemia ou mal-estar, siga seu plano de emergência.
            </p>
          </div>
        </div>
      </CozyCard>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function SettingRow({
  icon,
  label,
  helper,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  helper: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-2 flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left shadow-tile active:scale-[0.99]"
    >
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-accent text-muted-foreground">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-foreground">{label}</span>
        <span className="block text-xs font-bold text-muted-foreground">{helper}</span>
      </span>
      <span
        className={`relative h-8 w-14 rounded-full border transition ${
          active ? "border-primary bg-primary" : "border-border bg-muted"
        }`}
      >
        <span
          className={`absolute top-0.5 h-6 w-6 rounded-full bg-card shadow-tile transition ${
            active ? "left-6" : "left-0.5"
          }`}
        />
      </span>
    </button>
  );
}

function AccountCard() {
  const { user, signOut, deleteAccount } = useAuth();
  const [busy, setBusy] = useState(false);

  async function confirmDelete() {
    const ok = window.confirm(
      "Excluir sua conta apaga para sempre todas as medições, o perfil e a fazenda. Não dá para desfazer. Continuar?",
    );
    if (!ok) return;
    setBusy(true);
    try {
      await deleteAccount();
      toast.success("Conta e dados excluídos.");
    } catch {
      toast.error("Não foi possível excluir agora. Tente de novo com internet.");
      setBusy(false);
    }
  }

  return (
    <CozyCard>
      <h2 className="text-base font-bold">Conta</h2>
      <p className="mt-1 break-all text-xs font-bold text-muted-foreground">{user?.email}</p>
      <div className="mt-3 grid gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void signOut()}
          className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm font-bold text-muted-foreground disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" />
          Sair
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void confirmDelete()}
          className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-destructive/10 px-4 py-3 text-sm font-bold text-destructive disabled:opacity-60"
        >
          <Trash2 className="h-4 w-4" />
          Excluir conta e dados
        </button>
      </div>
    </CozyCard>
  );
}
