ALTER TABLE public.financial_records ADD COLUMN doctor_id uuid NULL;
CREATE INDEX financial_records_doctor_id_idx ON public.financial_records(doctor_id);

CREATE FUNCTION public.validate_financial_doctor() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.doctor_id IS NULL THEN RETURN NEW; END IF;
  IF NEW.type <> 'receita' THEN
    RAISE EXCEPTION 'Médico responsável só pode ser informado em receitas';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = NEW.doctor_id AND clinic_id = NEW.clinic_id AND role = 'medico'
  ) THEN
    RAISE EXCEPTION 'Médico responsável não pertence a esta clínica';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.validate_financial_doctor() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_validate_financial_doctor
BEFORE INSERT OR UPDATE OF doctor_id, type, clinic_id ON public.financial_records
FOR EACH ROW EXECUTE FUNCTION public.validate_financial_doctor();