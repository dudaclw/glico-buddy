import { createFileRoute, Link } from "@tanstack/react-router";
import { Bell, ChevronRight, Download } from "lucide-react";
import { toast } from "sonner";
import { useEffect, useState, type ReactNode } from "react";
import { Choice, Field } from "@/components/formBits";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMeasurements } from "@/hooks/useMeasurements";
import { useProfile } from "@/hooks/useProfile";
import { useRewards } from "@/hooks/useRewards";
import { useTheme } from "@/hooks/useTheme";
import { authEnabled, useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import {
  ageInYears,
  hasHealthData,
  HEALTH_BLOCKS,
  localDateKey,
  TREATMENT_LABELS,
} from "@/services/healthRecord";
import {
  areValidTargets,
  DEFAULT_FARM_NAME,
  DIABETES_TYPES,
  isCaregiverView,
  TARGET_LIMIT_MAX,
  TARGET_LIMIT_MIN,
  type DiabetesType,
} from "@/services/profile";
import type { AppTheme } from "@/services/theme";

export const Route = createFileRoute("/app/profile")({
  component: Profile,
});

const DIABETES_OPTIONS = Object.fromEntries(DIABETES_TYPES.map((t) => [t, t])) as Record<
  DiabetesType,
  string
>;

const THEMES: Array<{ id: AppTheme; label: string }> = [
  { id: "light", label: "Claro" },
  { id: "dark", label: "Escuro" },
  { id: "system", label: "Automático" },
];

function monthYear(iso: string) {
  const date = new Date(iso);
  const month = date.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
  return `${month}/${String(date.getFullYear()).slice(2)}`;
}

function formatBirthDate(value?: string) {
  if (!value) return "Não informada";
  const age = ageInYears(value);
  const date = new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR");
  return age === undefined ? date : `${date} (${age} ${age === 1 ? "ano" : "anos"})`;
}

function Profile() {
  const { profile, setProfile } = useProfile();
  const { measurements } = useMeasurements();
  const { rewards } = useRewards();
  const { theme, setTheme } = useTheme();
  const [editing, setEditing] = useState(false);
  const [editingTarget, setEditingTarget] = useState(false);
  // Contagens e datas vêm do aparelho; renderiza só no cliente para não divergir do SSR.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="min-h-[60vh]" />;

  const name = profile.name.trim();
  const initial = (name.charAt(0) || "N").toUpperCase();
  const oldest = measurements.length ? measurements[measurements.length - 1] : null;
  const since = profile.onboardedAt
    ? monthYear(profile.onboardedAt)
    : oldest
      ? monthYear(`${oldest.date}T12:00:00`)
      : "—";

  const exportData = () => {
    const data = { exportedAt: new Date().toISOString(), profile, measurements };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `nivelo-meus-dados-${localDateKey(new Date())}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Arquivo com seus dados baixado.");
  };

  return (
    <div className="-mx-5 -mt-7">
      <header className="relative flex flex-col gap-[18px] overflow-hidden bg-ocean px-5 pb-16 pt-7">
        <span
          aria-hidden
          className="pointer-events-none absolute -top-10 left-[46%] h-[360px] w-[110px] rotate-[22deg] bg-gradient-to-b from-white/15 to-transparent"
        />
        <h1 className="relative font-brand text-[30px] font-extrabold tracking-[-0.03em] text-white">
          Perfil
        </h1>
        <div className="relative flex items-center gap-3.5">
          <span
            aria-hidden
            className="grid h-[68px] w-[68px] shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#9EC0FF] to-white font-brand text-[28px] font-extrabold text-[#0E2A86]"
          >
            {initial}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="truncate text-[22px] font-extrabold text-white">
              {name || "Sem nome"}
            </span>
            <span className="text-sm text-white/80">
              {profile.diabetesType} · Meta {profile.targetMin}–{profile.targetMax} mg/dL
            </span>
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="glass min-h-11 shrink-0 rounded-full px-4 text-sm font-bold text-white active:scale-95"
          >
            Editar
          </button>
        </div>
        <dl className="relative grid grid-cols-3 gap-2">
          {[
            { value: rewards.careDrops, label: "ATP" },
            {
              value: measurements.length,
              label: measurements.length === 1 ? "registro" : "registros",
            },
            { value: since, label: "desde" },
          ].map((item) => (
            <div
              key={item.label}
              className="glass flex flex-col-reverse gap-0.5 rounded-2xl px-3 py-2.5"
            >
              <dt className="text-xs text-white/80">{item.label}</dt>
              <dd className="tabular text-lg font-bold text-white">{item.value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="relative -mt-9 flex flex-col gap-3 rounded-t-[32px] bg-background px-5 pb-6 pt-6">
        <HealthRecordSummary />

        <GroupLabel>Meta de glicemia</GroupLabel>
        <section className="flex flex-col gap-2.5 rounded-[20px] border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-baseline gap-1.5">
              <b className="font-brand text-[28px] tracking-[-0.02em]">
                {profile.targetMin} – {profile.targetMax}
              </b>
              <span className="text-[13px] font-semibold text-muted-foreground">mg/dL</span>
            </p>
            <button
              type="button"
              onClick={() => setEditingTarget(true)}
              className="min-h-10 rounded-xl border border-[#D6DFF7] bg-[#F3F6FF] px-3.5 text-sm font-bold text-secondary-foreground active:scale-95 dark:border-border dark:bg-secondary"
            >
              Ajustar
            </button>
          </div>
          <div
            aria-hidden
            className="h-2 rounded-full bg-[linear-gradient(90deg,#F2B38A_0%,#7FD3A0_18%,#7FD3A0_78%,#F6C27A_100%)]"
          />
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            Defina a meta com a sua equipe de saúde. Ela altera apenas as cores, os gráficos e o
            cálculo de tempo na meta.
          </p>
        </section>

        <GroupLabel>{isCaregiverView(profile) ? "Sobre quem você cuida" : "Sobre você"}</GroupLabel>
        <Group>
          {isCaregiverView(profile) && (
            <Row
              label="Seu nome"
              value={profile.caregiverName.trim() || "Não informado"}
              onClick={() => setEditing(true)}
            />
          )}
          <Row label="Nome" value={name || "Não informado"} onClick={() => setEditing(true)} />
          <Row
            label="Tipo de diabetes"
            value={profile.diabetesType}
            onClick={() => setEditing(true)}
          />
          <Row
            label="Tratamento"
            value={profile.treatment ? TREATMENT_LABELS[profile.treatment] : "Não informado"}
            onClick={() => setEditing(true)}
          />
          <Row
            label="Data de nascimento"
            value={formatBirthDate(profile.birthDate)}
            onClick={() => setEditing(true)}
          />
          <Row label="Nome da fazenda" value={profile.farmName} onClick={() => setEditing(true)} />
        </Group>

        <GroupLabel>Lembretes</GroupLabel>
        <Group>
          <div className="flex min-h-14 items-center gap-3 py-2.5">
            <IconTile className="bg-[#E6F1EA] text-[#1F6B40] dark:bg-[#15291f] dark:text-[#8fd6a5]">
              <Bell className="h-[18px] w-[18px]" />
            </IconTile>
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-[15px]">Missões na tela inicial</span>
              <span className="text-[13px] text-muted-foreground">
                Mostra a próxima medição do dia
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={profile.reminders}
              aria-label="Missões na tela inicial"
              onClick={() => setProfile({ ...profile, reminders: !profile.reminders })}
              className={cn(
                "relative h-[30px] w-[50px] shrink-0 rounded-full transition",
                profile.reminders ? "bg-primary" : "bg-[#D9CFC0] dark:bg-muted",
              )}
            >
              <span
                className={cn(
                  "absolute top-[3px] h-6 w-6 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-all",
                  profile.reminders ? "left-[23px]" : "left-[3px]",
                )}
              />
            </button>
          </div>
        </Group>

        <GroupLabel>Aparência</GroupLabel>
        <Group className="flex flex-col gap-2.5 py-3.5">
          <span id="theme-label" className="text-[15px]">
            Tema
          </span>
          <div
            role="radiogroup"
            aria-labelledby="theme-label"
            className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1"
          >
            {THEMES.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={theme === option.id}
                onClick={() => setTheme(option.id)}
                className={cn(
                  "min-h-10 rounded-[9px] text-sm transition",
                  theme === option.id
                    ? "bg-card font-bold text-foreground shadow-[0_1px_3px_rgba(18,32,63,0.12)]"
                    : "font-semibold text-muted-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </Group>

        <GroupLabel>Privacidade e dados</GroupLabel>
        <Group>
          <button type="button" onClick={exportData} className={rowClass}>
            <IconTile className="bg-secondary text-primary">
              <Download className="h-[18px] w-[18px]" />
            </IconTile>
            <span className="flex-1">Exportar meus dados</span>
            <ChevronRight className="h-4 w-4 text-[#9AA1B0]" strokeWidth={2.4} aria-hidden />
          </button>
        </Group>

        <DangerZone />

        <Footer />
      </div>

      <EditProfileDialog open={editing} onOpenChange={setEditing} />
      <TargetDialog open={editingTarget} onOpenChange={setEditingTarget} />
    </div>
  );
}

const rowClass =
  "flex min-h-14 w-full items-center gap-3 border-b border-[#F1EBE1] py-2.5 text-left text-[15px] text-foreground last:border-b-0 dark:border-border";

function GroupLabel({ children }: { children: ReactNode }) {
  return (
    <h2 className="mx-1 mt-2 font-sans text-[13px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
      {children}
    </h2>
  );
}

function Group({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-[20px] border border-border bg-card px-4", className)}>
      {children}
    </section>
  );
}

function IconTile({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn("grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px]", className)}
    >
      {children}
    </span>
  );
}

function Row({ label, value, onClick }: { label: string; value: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={rowClass}>
      <span>{label}</span>
      <span className="ml-auto flex min-w-0 items-center gap-1.5 text-sm font-medium text-muted-foreground">
        <span className="truncate">{value}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-[#9AA1B0]" strokeWidth={2.4} aria-hidden />
      </span>
    </button>
  );
}

function HealthRecordSummary() {
  const { profile } = useProfile();
  const total = HEALTH_BLOCKS.length;
  const done = HEALTH_BLOCKS.filter((block) =>
    profile.healthRecord.seenBlocks.includes(block),
  ).length;
  const r = 23;
  const circumference = 2 * Math.PI * r;

  return (
    <section className="flex items-center gap-3.5 rounded-[20px] border border-border bg-card p-4">
      <svg
        viewBox="0 0 56 56"
        className="h-14 w-14 shrink-0"
        role="img"
        aria-label={`${done} de ${total} partes preenchidas`}
      >
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="7" className="stroke-muted" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          className="stroke-primary"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - done / total)}
          transform="rotate(-90 28 28)"
        />
        <text x="28" y="33" textAnchor="middle" className="fill-foreground text-sm font-extrabold">
          {done}/{total}
        </text>
      </svg>
      <div className="flex flex-1 flex-col gap-0.5">
        <b className="text-base">Ficha de saúde</b>
        <span className="text-[13px] leading-snug text-muted-foreground">
          {done === total
            ? "Completa. Ela entra no relatório da consulta."
            : "Opcional. Ajuda a deixar o relatório da consulta mais completo."}
        </span>
        <Link to="/app/health" className="flex min-h-8 items-center text-sm font-bold text-primary">
          {done === 0
            ? "Começar a preencher"
            : done === total
              ? "Ver ou editar ficha"
              : "Continuar preenchendo"}
        </Link>
      </div>
    </section>
  );
}

function DangerZone() {
  const { profile, setProfile } = useProfile();
  const { deleteAccount } = useAuth();
  const [busy, setBusy] = useState(false);
  const record = profile.healthRecord;
  const hasRecord = hasHealthData(record) || record.seenBlocks.length > 0;

  if (!hasRecord && !authEnabled) return null;

  const eraseRecord = () => {
    const ok = window.confirm(
      "Apagar a ficha de saúde remove esses dados do aparelho e da sua conta. Suas medições continuam. Continuar?",
    );
    if (!ok) return;
    // dismissals no máximo: o convite em tela cheia não volta depois de apagar.
    setProfile({ ...profile, healthRecord: { seenBlocks: [] }, healthPrompt: { dismissals: 3 } });
    toast.success("Ficha de saúde apagada.");
  };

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

  const danger = cn(rowClass, "font-semibold text-destructive disabled:opacity-60");

  return (
    <>
      <Group className="mt-2">
        {hasRecord && (
          <button type="button" onClick={eraseRecord} className={danger}>
            Excluir ficha de saúde
          </button>
        )}
        {authEnabled && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void confirmDelete()}
            className={danger}
          >
            Excluir conta e todos os dados
          </button>
        )}
      </Group>
      <p className="mx-1 text-[13px] leading-relaxed text-muted-foreground">
        A exclusão é definitiva. Antes de confirmar, você pode exportar seus dados.
      </p>
    </>
  );
}

function Footer() {
  const { user, signOut } = useAuth();
  return (
    <div className="mt-4 flex flex-col items-center gap-2 text-center">
      {authEnabled && !user && (
        <div className="flex w-full flex-col items-center gap-2 rounded-2xl bg-secondary px-4 py-3.5 text-secondary-foreground">
          <p className="text-sm font-medium">Seus registros estão só neste celular.</p>
          <Link
            to="/login"
            className="flex min-h-11 items-center rounded-xl bg-primary px-5 text-[15px] font-bold text-primary-foreground active:scale-95"
          >
            Criar conta ou entrar
          </Link>
        </div>
      )}
      {authEnabled && user && (
        <>
          <button
            type="button"
            onClick={() => void signOut()}
            className="min-h-11 rounded-xl border border-[#E1D8CA] bg-card px-5 text-[15px] font-bold text-foreground active:scale-95 dark:border-border"
          >
            Sair da conta
          </button>
          <span className="break-all text-xs text-muted-foreground">{user.email}</span>
        </>
      )}
      <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
        O NIVELO é um diário pessoal, não um dispositivo médico. Decisões sobre o tratamento são com
        sua equipe de saúde.
      </p>
    </div>
  );
}

function EditProfileDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { profile, setProfile } = useProfile();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle>
            {isCaregiverView(profile) ? "Sobre quem você cuida" : "Sobre você"}
          </DialogTitle>
          <DialogDescription>As mudanças são salvas na hora.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {isCaregiverView(profile) && (
            <Field label="Seu nome (aparece em quem registrou)">
              <input
                value={profile.caregiverName}
                onChange={(event) => setProfile({ ...profile, caregiverName: event.target.value })}
                placeholder="Seu nome ou apelido"
                className="cozy-input"
              />
            </Field>
          )}
          <Field label={isCaregiverView(profile) ? "Nome de quem você cuida" : "Nome"}>
            <input
              value={profile.name}
              onChange={(event) => setProfile({ ...profile, name: event.target.value })}
              placeholder="Nome ou apelido"
              className="cozy-input"
            />
          </Field>
          <Choice
            label="Tipo de diabetes"
            options={DIABETES_OPTIONS}
            value={profile.diabetesType}
            onChange={(diabetesType) => setProfile({ ...profile, diabetesType })}
          />
          <Choice
            label="Tratamento atual"
            options={TREATMENT_LABELS}
            value={profile.treatment}
            onChange={(treatment) => setProfile({ ...profile, treatment })}
          />
          <Field label="Data de nascimento">
            <input
              type="date"
              max={localDateKey(new Date())}
              value={profile.birthDate ?? ""}
              onChange={(event) =>
                setProfile({ ...profile, birthDate: event.target.value || undefined })
              }
              className="cozy-input"
            />
          </Field>
          <Field label="Nome da fazenda">
            <input
              value={profile.farmName === DEFAULT_FARM_NAME ? "" : profile.farmName}
              onChange={(event) => setProfile({ ...profile, farmName: event.target.value })}
              placeholder={DEFAULT_FARM_NAME}
              className="cozy-input"
            />
          </Field>
        </div>
        <DialogFooter>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="min-h-12 w-full rounded-2xl bg-primary px-5 text-base font-bold text-primary-foreground active:scale-[0.98]"
          >
            Pronto
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TargetDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { profile, setProfile } = useProfile();
  // As metas ficam como texto enquanto a pessoa digita e só são salvas ao confirmar.
  const [targetMin, setTargetMin] = useState(String(profile.targetMin));
  const [targetMax, setTargetMax] = useState(String(profile.targetMax));
  const valid = areValidTargets(Number(targetMin), Number(targetMax));

  useEffect(() => {
    if (open) {
      setTargetMin(String(profile.targetMin));
      setTargetMax(String(profile.targetMax));
    }
  }, [open, profile.targetMin, profile.targetMax]);

  const save = () => {
    if (!valid) return;
    setProfile({ ...profile, targetMin: Number(targetMin), targetMax: Number(targetMax) });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl">
        <DialogHeader>
          <DialogTitle>Meta de glicemia</DialogTitle>
          <DialogDescription>Use a faixa combinada com a sua equipe de saúde.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Mínima (mg/dL)">
            <input
              inputMode="numeric"
              value={targetMin}
              onChange={(event) => setTargetMin(event.target.value.replace(/\D/g, ""))}
              className="cozy-input"
            />
          </Field>
          <Field label="Máxima (mg/dL)">
            <input
              inputMode="numeric"
              value={targetMax}
              onChange={(event) => setTargetMax(event.target.value.replace(/\D/g, ""))}
              className="cozy-input"
            />
          </Field>
        </div>
        {!valid && (
          <p className="text-xs font-bold text-destructive">
            Use valores entre {TARGET_LIMIT_MIN} e {TARGET_LIMIT_MAX} mg/dL, com a mínima menor que
            a máxima.
          </p>
        )}
        <DialogFooter>
          <button
            type="button"
            disabled={!valid}
            onClick={save}
            className="min-h-12 w-full rounded-2xl bg-primary px-5 text-base font-bold text-primary-foreground active:scale-[0.98] disabled:opacity-50"
          >
            Salvar meta
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
