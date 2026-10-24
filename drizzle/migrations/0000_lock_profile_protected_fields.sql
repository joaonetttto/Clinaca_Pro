CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('authenticated','anon') THEN
    IF NEW.must_change_password IS DISTINCT FROM OLD.must_change_password
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.clinic_id IS DISTINCT FROM OLD.clinic_id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Campos protegidos do perfil só podem ser alterados pelo administrador';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER protect_profile_fields BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_profile_fields();

CREATE OR REPLACE FUNCTION public.complete_password_change()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pwd_updated timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  SELECT updated_at INTO pwd_updated FROM auth.users WHERE id = auth.uid();
  IF pwd_updated IS NULL OR pwd_updated < now() - interval '5 minutes' THEN
    RAISE EXCEPTION 'Altere a senha antes de concluir';
  END IF;
  UPDATE public.profiles SET must_change_password = false WHERE user_id = auth.uid();
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.complete_password_change() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_password_change() TO authenticated;

DROP POLICY "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view clinic profiles" ON public.profiles FOR SELECT TO authenticated
USING (private.has_role(auth.uid(), 'admin'::app_role) AND clinic_id = private.get_user_clinic_id(auth.uid()));