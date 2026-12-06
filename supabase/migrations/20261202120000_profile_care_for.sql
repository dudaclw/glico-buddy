-- Para quem é o app: a própria pessoa com diabetes ou alguém que cuida dela.
-- A idade vem de birth_date, que já existe.
ALTER TABLE public.profiles
  ADD COLUMN care_for TEXT CHECK (care_for IN ('self', 'other'));
