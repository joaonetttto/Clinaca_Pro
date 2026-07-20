
DROP POLICY IF EXISTS "Clinic members can update appointments" ON public.appointments;
CREATE POLICY "Clinic members can update appointments" ON public.appointments
  FOR UPDATE USING (clinic_id = get_user_clinic_id(auth.uid()))
  WITH CHECK (clinic_id = get_user_clinic_id(auth.uid()));

DROP POLICY IF EXISTS "Clinic members can update patients" ON public.patients;
CREATE POLICY "Clinic members can update patients" ON public.patients
  FOR UPDATE USING (clinic_id = get_user_clinic_id(auth.uid()))
  WITH CHECK (clinic_id = get_user_clinic_id(auth.uid()));

DROP POLICY IF EXISTS "Doctors can update medical records" ON public.medical_records;
CREATE POLICY "Doctors can update medical records" ON public.medical_records
  FOR UPDATE USING ((clinic_id = get_user_clinic_id(auth.uid())) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'medico'::app_role)))
  WITH CHECK ((clinic_id = get_user_clinic_id(auth.uid())) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'medico'::app_role)));

DROP POLICY IF EXISTS "Admins can update financial records" ON public.financial_records;
CREATE POLICY "Admins can update financial records" ON public.financial_records
  FOR UPDATE USING ((clinic_id = get_user_clinic_id(auth.uid())) AND has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK ((clinic_id = get_user_clinic_id(auth.uid())) AND has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can update services" ON public.services;
CREATE POLICY "Admins can update services" ON public.services
  FOR UPDATE USING ((clinic_id = get_user_clinic_id(auth.uid())) AND has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK ((clinic_id = get_user_clinic_id(auth.uid())) AND has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
CREATE POLICY "Users can update own notifications" ON public.notifications
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
