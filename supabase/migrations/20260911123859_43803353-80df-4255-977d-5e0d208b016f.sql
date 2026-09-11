CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid,
  user_id uuid,
  table_name text NOT NULL,
  record_id uuid,
  action text NOT NULL CHECK (action IN ('insert','update','view')),
  changed_fields jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_clinic_created ON public.audit_logs (clinic_id, created_at DESC);
CREATE INDEX idx_audit_logs_record ON public.audit_logs (table_name, record_id);

GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read own clinic audit logs"
ON public.audit_logs FOR SELECT TO authenticated
USING (
  private.is_super_admin(auth.uid())
  OR (private.has_role(auth.uid(), 'admin') AND clinic_id = private.get_user_clinic_id(auth.uid()))
);

CREATE POLICY "Users log views in own clinic"
ON public.audit_logs FOR INSERT TO authenticated
WITH CHECK (
  action = 'view'
  AND user_id = auth.uid()
  AND clinic_id = private.get_user_clinic_id(auth.uid())
);

CREATE OR REPLACE FUNCTION public.log_audit_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  changed jsonb := NULL;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    SELECT jsonb_object_agg(key, jsonb_build_object('old', to_jsonb(OLD) -> key, 'new', value))
      INTO changed
      FROM jsonb_each(to_jsonb(NEW))
     WHERE to_jsonb(OLD) -> key IS DISTINCT FROM value;
    IF changed IS NULL THEN
      RETURN NEW;
    END IF;
  END IF;

  INSERT INTO public.audit_logs (clinic_id, user_id, table_name, record_id, action, changed_fields)
  VALUES (NEW.clinic_id, auth.uid(), TG_TABLE_NAME, NEW.id, lower(TG_OP), changed);

  RETURN NEW;
END;
$$;

CREATE TRIGGER audit_medical_records
AFTER INSERT OR UPDATE ON public.medical_records
FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();

CREATE TRIGGER audit_financial_records
AFTER INSERT OR UPDATE ON public.financial_records
FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();

CREATE TRIGGER audit_patients
AFTER INSERT OR UPDATE ON public.patients
FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();