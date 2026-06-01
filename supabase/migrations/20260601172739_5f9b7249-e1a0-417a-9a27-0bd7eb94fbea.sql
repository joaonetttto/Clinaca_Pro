CREATE TABLE public.subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID NOT NULL UNIQUE,
  plan TEXT NOT NULL DEFAULT 'ClinicPro',
  status TEXT NOT NULL DEFAULT 'trial',
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '7 days'),
  amount NUMERIC NOT NULL DEFAULT 99.90,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view subscription"
ON public.subscriptions FOR SELECT TO authenticated
USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Admins can insert subscription"
ON public.subscriptions FOR INSERT TO authenticated
WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update subscription"
ON public.subscriptions FOR UPDATE TO authenticated
USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_subscriptions_updated_at
BEFORE UPDATE ON public.subscriptions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_trigger();

-- Seed existing clinics with a trial subscription
INSERT INTO public.subscriptions (clinic_id, plan, status, start_date, end_date, amount)
SELECT id, 'ClinicPro', 'trial', CURRENT_DATE, CURRENT_DATE + INTERVAL '7 days', 99.90
FROM public.clinics
ON CONFLICT (clinic_id) DO NOTHING;