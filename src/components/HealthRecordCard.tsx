import { Link } from "@tanstack/react-router";
import { ClipboardList, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CozyCard } from "@/components/cozy";
import { Choice, Field } from "@/components/formBits";
import { useProfile } from "@/hooks/useProfile";
import {
  hasHealthData,
  HEALTH_BLOCKS,
  localDateKey,
  TREATMENT_LABELS,
} from "@/services/healthRecord";

// Card do Perfil: dados da entrada, status da ficha e como apagá-la (revogação LGPD).
export function HealthRecordCard() {
  const { profile, setProfile } = useProfile();
  const record = profile.healthRecord;
  const missing = HEALTH_BLOCKS.filter((block) => !record.seenBlocks.includes(block)).length;
  const hasRecord = hasHealthData(record) || record.seenBlocks.length > 0;

  const erase = () => {
    const ok = window.confirm(
      "Apagar a ficha de saúde remove esses dados do aparelho e da sua conta. Suas medições continuam. Continuar?",
    );
    if (!ok) return;
    // dismissals no máximo: o convite em tela cheia não volta depois de apagar.
    setProfile({ ...profile, healthRecord: { seenBlocks: [] }, healthPrompt: { dismissals: 3 } });
    toast.success("Ficha de saúde apagada.");
  };

  return (
    <CozyCard>
      <div className="mb-4 flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-secondary text-primary">
          <ClipboardList className="h-6 w-6" />
        </span>
        <div>
          <h2 className="text-lg font-black">Ficha de saúde</h2>
          <p className="text-xs font-bold text-muted-foreground">
            {missing === 0 ? "Completa" : `Faltam ${missing} de ${HEALTH_BLOCKS.length} blocos`}
          </p>
        </div>
      </div>

      <div className="space-y-3">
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
        <Choice
          label="Tratamento atual"
          options={TREATMENT_LABELS}
          value={profile.treatment}
          onChange={(treatment) => setProfile({ ...profile, treatment })}
        />
        <Link
          to="/app/health"
          className="block min-h-12 rounded-[1.35rem] bg-primary px-5 py-3 text-center text-base font-bold text-white shadow-cozy"
        >
          {missing === 0 ? "Ver ou editar ficha" : "Abrir ficha"}
        </Link>
        {hasRecord && (
          <button
            type="button"
            onClick={erase}
            className="flex w-full items-center justify-center gap-2 rounded-[1.35rem] px-5 py-2 text-sm font-bold text-destructive"
          >
            <Trash2 className="h-4 w-4" />
            Apagar ficha de saúde
          </button>
        )}
      </div>
    </CozyCard>
  );
}
