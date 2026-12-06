# Onboarding e anamnese — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Criar a entrada curta com consentimento LGPD, o convite para a ficha de saúde no 2º dia, a ficha em 5 blocos e a ficha impressa no PDF.

**Architecture:** A lógica pura (normalizar a ficha, decidir se o convite aparece, montar as linhas do PDF) fica em `src/services/healthRecord.ts`. Esse arquivo não tem imports `@/`, para que o teste no estilo de `scripts/check-farm-health.ts` rode com `node --experimental-strip-types`. O perfil local (`profile.ts`) ganha os campos novos e o `cloudSync.ts` envia e recebe esses campos. As telas são rotas TanStack: `/onboarding` fica fora do layout `/app`, e `/app/health` fica dentro dele. O layout `/app` manda para `/onboarding` quem ainda não tem `consentAt`.

**Tech Stack:** TanStack Start/Router, React, Tailwind, Supabase (migrations SQL), jsPDF, localStorage.

**Spec:** `docs/superpowers/specs/2026-12-01-onboarding-anamnese-design.md`

## Global Constraints

- Todo texto de interface em português do Brasil, no visual cozy (`CozyCard`, `PixelMascot`, `cozy-input`).
- Nenhum ATP é dado por preencher a entrada ou a ficha.
- O checkbox de consentimento começa desmarcado. Sem aceite, a pessoa não avança.
- Faixa-alvo padrão de 70–180, com limites de 50–300 (usar `areValidTargets`).
- O convite em tela cheia para depois de 3 "Agora não".
- Nenhuma dependência nova.
- Cada bloco da ficha pode ser pulado. A ficha conta como completa quando os 5 blocos foram vistos.

## Review Focus

- **Fuso e virada de dia:** quem conclui a entrada às 23h50 vê o convite no dia seguinte pela data local, nunca no mesmo dia. Teste no Task 1.
- **Dados antigos ou corrompidos no localStorage ou no JSON da nuvem** (campo com tipo errado, HbA1c "abc", lista com valor desconhecido): `normalizeHealthRecord` descarta o campo sem quebrar o app. Teste no Task 1.
- **Pessoa que já usa o app e loga num aparelho novo:** o `pull` traz `consent_at`, e a pessoa não é mandada de novo para `/onboarding`. Verificação manual no Task 2.
- **Valores fora da faixa** (HbA1c 40%, peso 0, altura 3 m, ano de diagnóstico no futuro): são descartados na normalização. Teste no Task 1.
- **Apagar a ficha:** limpa também a ficha na nuvem (envia `health_record: null`), não só a local. Verificação manual no Task 5.

---

### Task 1: Modelo da ficha e regra do convite (lógica pura + teste)

**Files:**
- Create: `src/services/healthRecord.ts`
- Create: `scripts/check-health-record.ts`

**Interfaces:**
- Produces:
  - `type Treatment = "none" | "basal" | "basal_bolus" | "pump"`, com `TREATMENT_LABELS: Record<Treatment, string>` ("Sem insulina", "Insulina basal", "Basal + rápida", "Bomba de insulina").
  - `HEALTH_BLOCKS = ["diagnosis", "treatment", "exams", "hypo", "conditions"] as const`, com `type HealthBlock`.
  - `type HealthRecord = { diagnosisYear?: number; doctorName?: string; insulins?: string; otherMeds?: OtherMed[]; otherMedsNote?: string; cgm?: "none" | "libre" | "dexcom" | "other"; hba1c?: number; hba1cMonth?: string /* "YYYY-MM" */; weightKg?: number; heightCm?: number; hypoCount3m?: "none" | "1-3" | "4-10" | "10+"; severeHypo?: boolean; hypoSymptoms?: "yes" | "sometimes" | "no"; conditions?: Condition[]; conditionsNote?: string; seenBlocks: HealthBlock[]; updatedAt?: string }`
  - `OtherMed = "metformina" | "isglt2" | "glp1" | "sulfonilureia" | "outro"`
  - `Condition = "hipertensao" | "colesterol" | "rins" | "retinopatia" | "neuropatia" | "coracao" | "tireoide" | "gestacao"`, com mapas `OTHER_MED_LABELS` e `CONDITION_LABELS`.
  - `type HealthPrompt = { dismissals: number; lastShown?: string /* YYYY-MM-DD */ }`
  - `normalizeHealthRecord(value: unknown, now?: Date): HealthRecord`
  - `isHealthRecordComplete(record: HealthRecord): boolean`: verdadeiro quando os 5 blocos estão em `seenBlocks`.
  - `shouldShowHealthPrompt(args: { onboardedAt?: string; record: HealthRecord; prompt: HealthPrompt; today: string }): "fullscreen" | "card" | "none"`
  - `healthRecordPdfLines(record: HealthRecord): string[]`
  - `localDateKey(date: Date): string`: data local em `YYYY-MM-DD`.

- [ ] **Step 1: Escrever o teste** `scripts/check-health-record.ts` (rodar com `node --experimental-strip-types scripts/check-health-record.ts`). Asserts:
  - `normalizeHealthRecord(null)` → `{ seenBlocks: [] }`
  - `normalizeHealthRecord({ hba1c: 7.2, weightKg: 80, heightCm: 170 }).hba1c === 7.2`
  - `hba1c` aceita de 3 a 20; `40` e `"abc"` → `undefined`
  - `weightKg` aceita de 20 a 400; `0` → `undefined`
  - `heightCm` aceita de 50 a 250; `300` → `undefined`
  - `diagnosisYear` aceita de 1900 até o ano de `now`; um ano futuro → `undefined`
  - `conditions: ["hipertensao", "xyz"]` → `["hipertensao"]`; `seenBlocks` com um bloco desconhecido é filtrado
  - textos (`doctorName`, `insulins`, notas) passam por trim e são cortados em 200 caracteres
  - `isHealthRecordComplete({ seenBlocks: [...HEALTH_BLOCKS] }) === true`; com 4 blocos, `false`
  - convite:
    - `onboardedAt` ausente → `"none"`
    - `onboardedAt` é hoje → `"none"`
    - `onboardedAt = "2026-12-01T23:50:00"` e `today = "2026-12-02"` → `"fullscreen"`
    - ficha completa → `"none"`
    - `lastShown === today` → `"card"`, para não reabrir a tela cheia no mesmo dia
    - `dismissals >= 3` → `"card"`
  - `localDateKey(new Date(2026, 11, 1, 23, 50)) === "2026-12-01"`
  - `healthRecordPdfLines({ seenBlocks: [] })` → `[]`
  - `healthRecordPdfLines({ hba1c: 7.2, hba1cMonth: "2026-10", seenBlocks: [] })` inclui `"HbA1c: 7,2% (10/2026)"`
  - peso e altura juntos geram `"IMC: 27,7"` (80 kg, 170 cm)
- [ ] **Step 2: Rodar e confirmar que falha** (o módulo ainda não existe).
- [ ] **Step 3: Implementar `src/services/healthRecord.ts`** sem imports `@/`. A comparação de dias usa `localDateKey(new Date(onboardedAt)) < today`. O PDF usa vírgula decimal (`toLocaleString("pt-BR")` com 1 casa) e só gera linhas para os campos preenchidos, com rótulos que vêm dos mapas `*_LABELS`.
- [ ] **Step 4: Rodar** e esperar `health record ok`.
- [ ] **Step 5: Commit** `feat: add health record model and prompt rule`

### Task 2: Perfil e sincronização com os campos novos

**Files:**
- Create: `supabase/migrations/20261201120000_onboarding_health_record.sql`
- Modify: `src/integrations/supabase/types.ts` (Row/Insert/Update de `profiles`)
- Modify: `src/services/profile.ts`
- Modify: `src/services/cloudSync.ts` (`pushProfile` ~l.161, `pull` ~l.260)

**Interfaces:**
- Consumes: `normalizeHealthRecord`, `Treatment`, `HealthRecord`, `HealthPrompt` (Task 1).
- Produces: `UserProfile` ganha os campos `birthDate?: string` (YYYY-MM-DD), `treatment?: Treatment`, `consentAt?: string`, `onboardedAt?: string`, `healthRecord: HealthRecord` e `healthPrompt: HealthPrompt`. O `DEFAULT_PROFILE` usa `healthRecord: { seenBlocks: [] }` e `healthPrompt: { dismissals: 0 }`.

- [ ] **Step 1: Migração.** Adicionar `ALTER TABLE public.profiles ADD COLUMN treatment TEXT CHECK (treatment IN ('none','basal','basal_bolus','pump')), ADD COLUMN consent_at TIMESTAMPTZ, ADD COLUMN onboarded_at TIMESTAMPTZ, ADD COLUMN health_record JSONB, ADD COLUMN health_prompt JSONB;`. A coluna `birth_date` já existe. As policies RLS de `profiles` continuam valendo.
- [ ] **Step 2: Atualizar os tipos** em `types.ts`: `treatment: string | null`, `consent_at: string | null`, `onboarded_at: string | null`, `health_record: Json | null`, `health_prompt: Json | null` (e as versões opcionais em Insert/Update).
- [ ] **Step 3: `normalizeProfile`.**
  - `birthDate` só é aceito se casar com `/^\d{4}-\d{2}-\d{2}$/` e não estiver no futuro.
  - `treatment` precisa estar entre as chaves de `TREATMENT_LABELS`.
  - `consentAt` e `onboardedAt` são strings ISO válidas (`!isNaN(Date.parse)`).
  - `healthRecord` passa por `normalizeHealthRecord`.
  - `healthPrompt.dismissals` é um inteiro de 0 a 99.
- [ ] **Step 4: `pushProfile`.** Enviar `birth_date`, `treatment`, `consent_at`, `onboarded_at`, `health_record` (com `null` quando `seenBlocks` está vazio e não há nenhum campo preenchido) e `health_prompt`.
- [ ] **Step 5: `pull`.** Mapear as colunas novas de volta para o objeto salvo em `PROFILE_STORAGE_KEY`. Hoje `remoteProfileUsed` só olha `farm_name`; passa a valer também quando `consent_at` está preenchido.
- [ ] **Step 6: Verificar.** Rodar `npx tsc --noEmit` sem erros novos, aplicar a migração no Supabase local (`supabase db reset` ou `supabase migration up`) e conferir as colunas.
- [ ] **Step 7: Commit** `feat: store onboarding and health record in profile`

### Task 3: Rota `/onboarding` e redirecionamento

**Files:**
- Create: `src/routes/onboarding.tsx`
- Modify: `src/routes/app.tsx` (depois da checagem de auth)

**Interfaces:**
- Consumes: `useProfile`, `useAuth`/`authEnabled`, `UserProfile` (Task 2), `TREATMENT_LABELS`, `DIABETES_TYPES`, `areValidTargets`, `useMeasurements`.
- Produces: rota `/onboarding`. Quando termina, grava `consentAt` e `onboardedAt` (ISO de agora) e navega para `/app/new`.

- [ ] **Step 1: Redirecionamento em `app.tsx`.** Quando o perfil não tem `consentAt` e a sessão está pronta, fazer `navigate({ to: "/onboarding", replace: true })` dentro de um `useEffect`, seguindo o mesmo padrão já usado para `/login`. Isso também vale com auth desligada: o consentimento é sempre exigido.
- [ ] **Step 2: Construir as 4 telas em `onboarding.tsx`** (estado local `step` de 0 a 3, barra de progresso, botão "Voltar" a partir da tela 1):
  - **Boas-vindas:** `PixelMascot`, o título "Bem-vindo(a) ao Glico Buddy" e a frase "Registre sua glicemia e cuide da sua fazenda. Cada registro faz as plantas crescerem."
  - **Consentimento:** o texto lista o que é coletado (glicemias, insulina e, depois, uma ficha de saúde opcional), para quê (seu diário e o relatório que você leva ao médico), onde fica (na sua conta, protegida por login) e como revogar (Perfil → Apagar ficha de saúde ou Excluir conta). Inclui a linha "O Glico Buddy não é dispositivo médico e não substitui sua equipe de saúde." O checkbox começa desmarcado, com o rótulo "Concordo com o uso dos meus dados de saúde para essas finalidades". O botão "Continuar" fica desabilitado sem o aceite.
  - **Sobre você:** nome, data de nascimento (`<input type="date">` com `max` = hoje), tipo de diabetes (`DIABETES_TYPES`) e tratamento (`TREATMENT_LABELS`, botões de escolha única).
  - **Sua meta:** mostra "70 a 180 mg/dL" com o botão "Meu médico passou outra", que abre os dois campos validados por `areValidTargets`. Abaixo, o switch de lembretes e o botão "Fazer meu primeiro registro".
- [ ] **Step 3: Tratar quem já usa o app.** Se a pessoa já tem medições (`measurements.length > 0`) ao entrar em `/onboarding`, ela vê só a tela de consentimento. O aceite grava `consentAt`; `onboardedAt` só é gravado se ainda não existir, usando o momento do aceite. Depois disso, a pessoa vai para `/app`.
- [ ] **Step 4: Verificar no preview.**
  - Pessoa nova: login → `/onboarding`. O botão "Continuar" fica bloqueado sem o checkbox. Ao terminar, a pessoa cai em `/app/new`, e recarregar não volta para o onboarding.
  - Pessoa que já usa o app: vê só a tela de consentimento.
  - Rodar `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `feat: add onboarding flow with LGPD consent`

### Task 4: Ficha de saúde `/app/health` e convite do 2º dia

**Files:**
- Create: `src/routes/app.health.tsx`
- Create: `src/components/HealthPrompt.tsx`
- Modify: `src/routes/app.index.tsx` (renderizar `<HealthPrompt />` no topo)

**Interfaces:**
- Consumes: `HealthRecord`, `HEALTH_BLOCKS`, os mapas de rótulos, `isHealthRecordComplete`, `shouldShowHealthPrompt`, `localDateKey` (Task 1) e `useProfile` (Task 2).
- Produces: rota `/app/health` (aceita `?block=<HealthBlock>` opcional para abrir um bloco específico) e o componente `HealthPrompt`.

- [ ] **Step 1: Montar a ficha `app.health.tsx`.**
  - Mostra um bloco por vez, com o contador "Bloco 2 de 5".
  - Os botões são "Salvar e continuar" e "Pular". Os dois acrescentam o bloco a `seenBlocks` e gravam `updatedAt`.
  - Ao terminar, mostra "Ficha completa! Ela vai aparecer no seu relatório em PDF." e o botão "Voltar ao início".
  - Os campos seguem a spec, seção 3. HbA1c, peso e altura usam `type="number"` com `step` e limites iguais aos do Task 1; o mês da HbA1c usa `type="month"`.
  - A ficha pode ser reaberta: ela mostra os valores salvos e permite editar.
- [ ] **Step 2: Componente `HealthPrompt.tsx`** (o modo é calculado com `today = localDateKey(new Date())`):
  - **`"fullscreen"`:** overlay fixo com o mascote, o texto "Agora que você já conhece a fazenda, que tal completar sua ficha de saúde? Leva uns 3 minutos e deixa seu relatório pro médico completo." e os botões "Completar agora" (navega para `/app/health`) e "Agora não". Ao abrir, grava `lastShown = today`. "Agora não" soma 1 a `dismissals` e fecha.
  - **`"card"`:** `CozyCard` pequeno com "Complete sua ficha de saúde" e um link para `/app/health`.
  - **`"none"`:** não renderiza nada.
- [ ] **Step 3: Verificar no preview.**
  - Pelo console, editar o `onboardedAt` do perfil para ontem e recarregar `/app`: o overlay aparece. Recarregar de novo mostra o card, porque `lastShown` já é hoje.
  - Com `dismissals` em 3, aparece só o card.
  - Completar os 5 blocos faz o convite sumir.
- [ ] **Step 4: Commit** `feat: add health record form and day-two prompt`

### Task 5: Perfil (atalhos e apagar ficha) e PDF

**Files:**
- Modify: `src/routes/app.profile.tsx`
- Modify: `src/utils/glucosePdf.ts` (cabeçalho, ~l.66–76)
- Modify: `src/routes/app.reports.tsx` (~l.255)

**Interfaces:**
- Consumes: `healthRecordPdfLines`, `isHealthRecordComplete` (Task 1) e `UserProfile` (Task 2).

- [ ] **Step 1: Perfil.**
  - Novo card "Ficha de saúde", com o status ("Completa" / "Faltam N blocos") e o botão "Abrir ficha" (`/app/health`).
  - Botão "Apagar ficha de saúde", com confirmação: grava `healthRecord: { seenBlocks: [] }` e `healthPrompt: { dismissals: 3 }`, para o convite não reaparecer em tela cheia.
  - Mostrar a data de nascimento e o tratamento como campos editáveis.
- [ ] **Step 2: PDF.** Depois da linha de cabeçalho atual, quando `healthRecordPdfLines(profile.healthRecord)` não vier vazio:
  - escrever "Ficha clínica" em negrito, seguido das linhas em 2 colunas e de "Atualizada em DD/MM/AAAA";
  - acrescentar `Tratamento: <label>` ao cabeçalho quando houver tratamento;
  - descer o `startY` da tabela na mesma medida, para não sobrepor.
- [ ] **Step 3: Relatórios.** Antes de gerar o PDF, se a ficha não estiver completa, mostrar um `toast` com a ação "Completar ficha" (navega para `/app/health`). O PDF é gerado mesmo assim.
- [ ] **Step 4: Verificar.**
  - Gerar o PDF com a ficha preenchida e sem ficha. Nos dois casos, a tabela não pode ficar sobreposta.
  - Apagar a ficha e conferir na aba de rede que o upsert de `profiles` envia `health_record: null`.
  - Rodar `npx tsc --noEmit` e `node --experimental-strip-types scripts/check-health-record.ts`.
- [ ] **Step 5: Commit** `feat: show health record in profile and PDF`
