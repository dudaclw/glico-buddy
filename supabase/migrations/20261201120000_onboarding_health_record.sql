-- Onboarding (consentimento LGPD) e ficha de saúde.
-- birth_date já existe; passa a ser usado pela entrada.
-- A ficha é JSON porque são muitos campos opcionais, só exibidos e impressos.
ALTER TABLE public.profiles
  ADD COLUMN treatment TEXT CHECK (treatment IN ('none', 'basal', 'basal_bolus', 'pump')),
  ADD COLUMN consent_at TIMESTAMPTZ,
  ADD COLUMN onboarded_at TIMESTAMPTZ,
  ADD COLUMN health_record JSONB,
  ADD COLUMN health_prompt JSONB;
