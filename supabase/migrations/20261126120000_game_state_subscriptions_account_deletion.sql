-- Medições: limites de valor e data de edição.
ALTER TABLE public.measurements
  ADD COLUMN updated_at TIMESTAMPTZ,
  ADD COLUMN reward_granted BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT measurements_glucose_range CHECK (glucose_value BETWEEN 20 AND 600),
  ADD CONSTRAINT measurements_insulin_range CHECK (insulin_units IS NULL OR insulin_units BETWEEN 0 AND 300);

-- Perfil: campos que o app já usa localmente.
ALTER TABLE public.profiles
  ADD COLUMN farm_name TEXT,
  ADD COLUMN reminders BOOLEAN NOT NULL DEFAULT true,
  ADD CONSTRAINT profiles_targets_valid CHECK (
    target_min BETWEEN 50 AND 300 AND target_max BETWEEN 50 AND 300 AND target_min < target_max
  );

-- Estado do jogo (ATP, fazenda, inventário, coleção, sequência) em um JSON por pessoa.
-- Espelha as chaves glicotrack_* do localStorage, então a migração dos dados é uma cópia.
-- ponytail: o cliente ainda grava o ATP direto; mover as regras para uma função no
-- servidor quando houver algo de valor real ligado ao ATP.
CREATE TABLE public.game_state (
  user_id UUID NOT NULL PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.game_state TO authenticated;
GRANT ALL ON public.game_state TO service_role;

ALTER TABLE public.game_state ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own game state" ON public.game_state FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own game state" ON public.game_state FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own game state" ON public.game_state FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Assinatura premium. A pessoa só lê; quem grava é o servidor (webhook da loja / RevenueCat)
-- com a service_role. Fica fora de profiles porque profiles aceita UPDATE da própria pessoa.
CREATE TABLE public.subscriptions (
  user_id UUID NOT NULL PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'premium')),
  status TEXT NOT NULL DEFAULT 'active',
  store TEXT CHECK (store IN ('app_store', 'play_store', 'web')),
  expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own subscription" ON public.subscriptions FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Impede trocar o id do perfil para o de outra pessoa.
DROP POLICY "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Exclusão de conta pelo próprio app (exigida pelas lojas e pela LGPD).
-- Apagar o usuário em auth.users apaga perfil, medições, jogo e assinatura em cascata.
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;
  DELETE FROM auth.users WHERE id = auth.uid();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;
