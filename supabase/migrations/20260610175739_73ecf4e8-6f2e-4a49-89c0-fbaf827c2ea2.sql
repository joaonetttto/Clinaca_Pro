
-- Helper function
CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = 'super_admin'::app_role
  )
$$;

-- Clinics
CREATE POLICY "Super admins view all clinics" ON public.clinics
  FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

CREATE POLICY "Super admins update all clinics" ON public.clinics
  FOR UPDATE TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- Subscriptions
CREATE POLICY "Super admins view all subscriptions" ON public.subscriptions
  FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

CREATE POLICY "Super admins update all subscriptions" ON public.subscriptions
  FOR UPDATE TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "Super admins delete subscriptions" ON public.subscriptions
  FOR DELETE TO authenticated
  USING (public.is_super_admin(auth.uid()));

-- Subscription payments
CREATE POLICY "Super admins view all payments" ON public.subscription_payments
  FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

-- Profiles (so we can show responsible/owner per clinic)
CREATE POLICY "Super admins view all profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));
