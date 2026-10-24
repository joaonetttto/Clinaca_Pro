CREATE OR REPLACE FUNCTION public.handle_password_changed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.encrypted_password IS DISTINCT FROM OLD.encrypted_password THEN
    UPDATE public.profiles SET must_change_password = false WHERE user_id = NEW.id;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.handle_password_changed() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_password_changed AFTER UPDATE OF encrypted_password ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_password_changed();
DROP FUNCTION public.complete_password_change();