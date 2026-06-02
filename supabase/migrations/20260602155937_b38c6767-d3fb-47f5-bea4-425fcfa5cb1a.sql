CREATE TABLE public.subscription_payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  subscription_id UUID NOT NULL,
  clinic_id UUID NOT NULL,
  amount NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pendente',
  payment_method TEXT,
  reference TEXT,
  billing_date DATE NOT NULL DEFAULT CURRENT_DATE,
  paid_at TIMESTAMP WITH TIME ZONE,
  gateway TEXT DEFAULT 'simulado',
  gateway_transaction_id TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.subscription_payments TO authenticated;
GRANT ALL ON public.subscription_payments TO service_role;

ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view payments"
ON public.subscription_payments
FOR SELECT
TO authenticated
USING (clinic_id = get_user_clinic_id(auth.uid()));

CREATE POLICY "Admins can insert payments"
ON public.subscription_payments
FOR INSERT
TO authenticated
WITH CHECK ((clinic_id = get_user_clinic_id(auth.uid())) AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update payments"
ON public.subscription_payments
FOR UPDATE
TO authenticated
USING ((clinic_id = get_user_clinic_id(auth.uid())) AND has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_subscription_payments_updated_at
BEFORE UPDATE ON public.subscription_payments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_trigger();

CREATE INDEX idx_subscription_payments_clinic ON public.subscription_payments(clinic_id, billing_date DESC);
CREATE INDEX idx_subscription_payments_subscription ON public.subscription_payments(subscription_id);