DROP POLICY "Clinic members can view notifications" ON public.notifications;
DROP POLICY "Clinic members can update notifications" ON public.notifications;
DROP POLICY "Clinic members can view payments" ON public.subscription_payments;
CREATE POLICY "Clinic admins can view payments" ON public.subscription_payments FOR SELECT TO authenticated
USING (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::app_role));