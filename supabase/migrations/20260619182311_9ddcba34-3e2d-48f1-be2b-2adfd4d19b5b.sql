
-- Notification preferences
CREATE TABLE public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  notify_new_patient boolean NOT NULL DEFAULT true,
  notify_new_appointment boolean NOT NULL DEFAULT true,
  notify_appointment_cancelled boolean NOT NULL DEFAULT true,
  notify_payment_received boolean NOT NULL DEFAULT true,
  notify_subscription_expiring boolean NOT NULL DEFAULT true,
  notify_subscription_expired boolean NOT NULL DEFAULT true,
  notify_system_alerts boolean NOT NULL DEFAULT true,
  channel_system boolean NOT NULL DEFAULT true,
  channel_email boolean NOT NULL DEFAULT false,
  channel_whatsapp boolean NOT NULL DEFAULT false,
  channel_sms boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_preferences TO authenticated;
GRANT ALL ON public.notification_preferences TO service_role;

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own preferences"
ON public.notification_preferences FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER notification_preferences_updated_at
BEFORE UPDATE ON public.notification_preferences
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_trigger();

-- Patient reminders
CREATE TABLE public.patient_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  appointment_id uuid,
  reminder_type text NOT NULL CHECK (reminder_type IN ('confirmation', '24h_before', 'reschedule', 'cancellation')),
  channel text NOT NULL DEFAULT 'system' CHECK (channel IN ('system', 'email', 'whatsapp', 'sms')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'cancelled')),
  scheduled_for timestamptz,
  sent_at timestamptz,
  message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX patient_reminders_clinic_idx ON public.patient_reminders(clinic_id);
CREATE INDEX patient_reminders_status_idx ON public.patient_reminders(status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.patient_reminders TO authenticated;
GRANT ALL ON public.patient_reminders TO service_role;

ALTER TABLE public.patient_reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members read reminders"
ON public.patient_reminders FOR SELECT
TO authenticated
USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Clinic members insert reminders"
ON public.patient_reminders FOR INSERT
TO authenticated
WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Clinic members update reminders"
ON public.patient_reminders FOR UPDATE
TO authenticated
USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Clinic members delete reminders"
ON public.patient_reminders FOR DELETE
TO authenticated
USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE TRIGGER patient_reminders_updated_at
BEFORE UPDATE ON public.patient_reminders
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_trigger();

-- Enable realtime for notifications bell
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
