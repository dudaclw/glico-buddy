-- Bloco A (F1): perfis de cuidado.
-- A conta (profiles) pertence sempre a um adulto responsável. A pessoa cujas glicemias são
-- registradas é um perfil de cuidado (uma criança, ou o próprio adulto), e as medições
-- passam a ser ligadas a esse perfil.

-- Conta: nome do responsável e perfil aberto por último.
ALTER TABLE public.profiles
  ADD COLUMN caregiver_name TEXT,
  ADD COLUMN active_profile_id UUID;

CREATE TABLE public.care_profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('child', 'self')),
  name TEXT NOT NULL DEFAULT '',
  -- Artigo usado nas mensagens ("Como a Lia está hoje?"). NULL = sem artigo.
  article TEXT CHECK (article IN ('a', 'o')),
  birth_date DATE,
  diabetes_type TEXT,
  treatment TEXT CHECK (treatment IN ('none', 'basal', 'basal_bolus', 'pump')),
  target_min INTEGER NOT NULL DEFAULT 70,
  target_max INTEGER NOT NULL DEFAULT 180,
  health_record JSONB,
  health_prompt JSONB,
  -- Consentimento parental (LGPD art. 14): quem consentiu, quando e com qual texto.
  parental_consent_at TIMESTAMPTZ,
  parental_consent_by UUID REFERENCES auth.users ON DELETE SET NULL,
  parental_consent_name TEXT,
  parental_consent_version TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT care_profiles_targets_valid CHECK (
    target_min BETWEEN 50 AND 300 AND target_max BETWEEN 50 AND 300 AND target_min < target_max
  ),
  -- Perfil de criança só existe com o consentimento de um responsável gravado.
  CONSTRAINT care_profiles_child_consent CHECK (
    kind <> 'child' OR parental_consent_at IS NOT NULL
  )
);

CREATE INDEX idx_care_profiles_owner ON public.care_profiles(owner_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_profiles TO authenticated;
GRANT ALL ON public.care_profiles TO service_role;

ALTER TABLE public.care_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners view own care profiles" ON public.care_profiles
  FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "Owners insert own care profiles" ON public.care_profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Owners update own care profiles" ON public.care_profiles
  FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Owners delete own care profiles" ON public.care_profiles
  FOR DELETE TO authenticated USING (auth.uid() = owner_id);

-- Medições: perfil e quem registrou. profile_id fica opcional para versões antigas do app.
ALTER TABLE public.measurements
  ADD COLUMN profile_id UUID REFERENCES public.care_profiles ON DELETE CASCADE,
  ADD COLUMN recorded_by UUID REFERENCES auth.users ON DELETE SET NULL,
  ADD COLUMN recorded_by_name TEXT;

CREATE INDEX idx_measurements_profile_date ON public.measurements(profile_id, measured_at DESC);

-- Medição só pode apontar para perfil do próprio usuário.
DROP POLICY "Users insert own measurements" ON public.measurements;
DROP POLICY "Users update own measurements" ON public.measurements;
CREATE POLICY "Users insert own measurements" ON public.measurements
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = user_id
    AND (
      profile_id IS NULL
      OR EXISTS (SELECT 1 FROM public.care_profiles cp WHERE cp.id = profile_id AND cp.owner_id = auth.uid())
    )
  );
CREATE POLICY "Users update own measurements" ON public.measurements
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (
    auth.uid() = user_id
    AND (
      profile_id IS NULL
      OR EXISTS (SELECT 1 FROM public.care_profiles cp WHERE cp.id = profile_id AND cp.owner_id = auth.uid())
    )
  );

-- Migração dos dados atuais: um perfil por conta, com os dados que estavam em profiles.
-- Contas de cuidador (care_for = 'other') já aceitaram o consentimento LGPD antes desta versão;
-- o consentimento parental específico é pedido de novo pelo app (parental_consent_at fica com o
-- aceite antigo só para não violar a regra; o app marca a versão 'legado' e pede o novo aceite).
INSERT INTO public.care_profiles (
  owner_id, kind, name, birth_date, diabetes_type, treatment, target_min, target_max,
  health_record, health_prompt, parental_consent_at, parental_consent_version
)
SELECT
  p.id,
  CASE WHEN p.care_for = 'other' THEN 'child' ELSE 'self' END,
  COALESCE(p.name, ''),
  p.birth_date,
  p.diabetes_type,
  p.treatment,
  p.target_min,
  p.target_max,
  p.health_record,
  p.health_prompt,
  CASE WHEN p.care_for = 'other' THEN COALESCE(p.consent_at, now()) END,
  CASE WHEN p.care_for = 'other' THEN 'legado' END
FROM public.profiles p
WHERE NOT EXISTS (SELECT 1 FROM public.care_profiles cp WHERE cp.owner_id = p.id);

UPDATE public.profiles p
SET active_profile_id = cp.id
FROM public.care_profiles cp
WHERE cp.owner_id = p.id AND p.active_profile_id IS NULL;

UPDATE public.measurements m
SET profile_id = cp.id
FROM public.care_profiles cp
WHERE cp.owner_id = m.user_id AND m.profile_id IS NULL;
