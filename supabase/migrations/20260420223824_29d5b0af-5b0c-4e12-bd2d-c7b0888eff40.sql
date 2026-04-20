CREATE POLICY "Admins can delete patients"
ON public.patients
FOR DELETE
TO authenticated
USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'admin'::app_role));