
-- =========================================================================
-- 1. Drop the legacy clinics.password_hash column (credentials live in auth)
-- =========================================================================
ALTER TABLE public.clinics DROP COLUMN IF EXISTS password_hash;

-- =========================================================================
-- 2. Move SECURITY DEFINER helpers to a private schema (hidden from PostgREST)
-- =========================================================================
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- Drop old public helpers AFTER dropping every policy that references them.
-- We drop and recreate all dependent policies below.

-- --- Drop all policies that reference the public helpers ---
-- public schema
DROP POLICY IF EXISTS "Clinic members can insert appointments" ON public.appointments;
DROP POLICY IF EXISTS "Clinic members can update appointments" ON public.appointments;
DROP POLICY IF EXISTS "Clinic members can view appointments" ON public.appointments;

DROP POLICY IF EXISTS "Admins can insert branding" ON public.clinic_branding;
DROP POLICY IF EXISTS "Admins can update branding" ON public.clinic_branding;
DROP POLICY IF EXISTS "Clinic members can view branding" ON public.clinic_branding;

DROP POLICY IF EXISTS "Admins can insert settings" ON public.clinic_settings;
DROP POLICY IF EXISTS "Admins can update settings" ON public.clinic_settings;
DROP POLICY IF EXISTS "Clinic members can view settings" ON public.clinic_settings;

DROP POLICY IF EXISTS "Admins can update own clinic" ON public.clinics;
DROP POLICY IF EXISTS "Super admins update all clinics" ON public.clinics;
DROP POLICY IF EXISTS "Super admins view all clinics" ON public.clinics;
DROP POLICY IF EXISTS "Users can view own clinic" ON public.clinics;

DROP POLICY IF EXISTS "Admins can insert financial records" ON public.financial_records;
DROP POLICY IF EXISTS "Admins can update financial records" ON public.financial_records;
DROP POLICY IF EXISTS "Admins can view financial records" ON public.financial_records;

DROP POLICY IF EXISTS "Doctors and admins can view medical records" ON public.medical_records;
DROP POLICY IF EXISTS "Doctors can insert medical records" ON public.medical_records;
DROP POLICY IF EXISTS "Doctors can update medical records" ON public.medical_records;

DROP POLICY IF EXISTS "Clinic members can insert notifications" ON public.notifications;
-- (other notifications policies may reference the helpers too)
DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname IN ('public','storage')
      AND (
        COALESCE(qual,'')       ~ '(has_role|get_user_clinic_id|is_super_admin)\('
        OR COALESCE(with_check,'') ~ '(has_role|get_user_clinic_id|is_super_admin)\('
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
  END LOOP;
END $$;

-- --- Drop old public helpers ---
DROP FUNCTION IF EXISTS public.has_role(uuid, public.app_role);
DROP FUNCTION IF EXISTS public.get_user_clinic_id(uuid);
DROP FUNCTION IF EXISTS public.is_super_admin(uuid);

-- --- Recreate helpers in private schema ---
CREATE OR REPLACE FUNCTION private.get_user_clinic_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT clinic_id FROM public.profiles WHERE user_id = _user_id LIMIT 1 $$;

-- has_role now also verifies the role belongs to the user's own clinic
-- (super_admin is global and does not require a clinic match).
CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = _user_id
      AND ur.role = _role
      AND (
        ur.role = 'super_admin'::public.app_role
        OR ur.clinic_id = (SELECT clinic_id FROM public.profiles WHERE user_id = _user_id LIMIT 1)
      )
  )
$$;

CREATE OR REPLACE FUNCTION private.is_super_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = 'super_admin'::public.app_role
  )
$$;

-- Keep them callable inside RLS policies but not through the API surface.
REVOKE ALL ON FUNCTION private.get_user_clinic_id(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_super_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.get_user_clinic_id(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_super_admin(uuid) TO authenticated, service_role;

-- Tighten handle_new_user (SECURITY DEFINER, called only by an auth trigger).
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, authenticated, anon;

-- =========================================================================
-- 3. Recreate policies using private.* helpers
-- =========================================================================

-- appointments
CREATE POLICY "Clinic members can view appointments" ON public.appointments
  FOR SELECT TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Clinic members can insert appointments" ON public.appointments
  FOR INSERT TO authenticated
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Clinic members can update appointments" ON public.appointments
  FOR UPDATE TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()))
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()));

-- clinic_branding
CREATE POLICY "Clinic members can view branding" ON public.clinic_branding
  FOR SELECT TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Admins can insert branding" ON public.clinic_branding
  FOR INSERT TO authenticated
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins can update branding" ON public.clinic_branding
  FOR UPDATE TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));

-- clinic_settings
CREATE POLICY "Clinic members can view settings" ON public.clinic_settings
  FOR SELECT TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Admins can insert settings" ON public.clinic_settings
  FOR INSERT TO authenticated
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins can update settings" ON public.clinic_settings
  FOR UPDATE TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));

-- clinics
CREATE POLICY "Users can view own clinic" ON public.clinics
  FOR SELECT TO authenticated
  USING (id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Super admins view all clinics" ON public.clinics
  FOR SELECT TO authenticated
  USING (private.is_super_admin(auth.uid()));
CREATE POLICY "Admins can update own clinic" ON public.clinics
  FOR UPDATE TO authenticated
  USING (id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Super admins update all clinics" ON public.clinics
  FOR UPDATE TO authenticated
  USING (private.is_super_admin(auth.uid()))
  WITH CHECK (private.is_super_admin(auth.uid()));

-- financial_records
CREATE POLICY "Admins can view financial records" ON public.financial_records
  FOR SELECT TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins can insert financial records" ON public.financial_records
  FOR INSERT TO authenticated
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins can update financial records" ON public.financial_records
  FOR UPDATE TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));

-- medical_records
CREATE POLICY "Doctors and admins can view medical records" ON public.medical_records
  FOR SELECT TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()) AND (private.has_role(auth.uid(), 'admin'::public.app_role) OR private.has_role(auth.uid(), 'medico'::public.app_role)));
CREATE POLICY "Doctors can insert medical records" ON public.medical_records
  FOR INSERT TO authenticated
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()) AND (private.has_role(auth.uid(), 'admin'::public.app_role) OR private.has_role(auth.uid(), 'medico'::public.app_role)));
CREATE POLICY "Doctors can update medical records" ON public.medical_records
  FOR UPDATE TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()) AND (private.has_role(auth.uid(), 'admin'::public.app_role) OR private.has_role(auth.uid(), 'medico'::public.app_role)))
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()) AND (private.has_role(auth.uid(), 'admin'::public.app_role) OR private.has_role(auth.uid(), 'medico'::public.app_role)));

-- notifications (view/update/delete/insert – recreate all needed variants)
CREATE POLICY "Clinic members can view notifications" ON public.notifications
  FOR SELECT TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Clinic members can insert notifications" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Clinic members can update notifications" ON public.notifications
  FOR UPDATE TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()))
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()));

-- patient_reminders
CREATE POLICY "Clinic members read reminders" ON public.patient_reminders
  FOR SELECT TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Clinic members insert reminders" ON public.patient_reminders
  FOR INSERT TO authenticated
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Clinic members update reminders" ON public.patient_reminders
  FOR UPDATE TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()))
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Clinic members delete reminders" ON public.patient_reminders
  FOR DELETE TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()));

-- patients
CREATE POLICY "Clinic members can view patients" ON public.patients
  FOR SELECT TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Clinic members can insert patients" ON public.patients
  FOR INSERT TO authenticated
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Clinic members can update patients" ON public.patients
  FOR UPDATE TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()))
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Admins can delete patients" ON public.patients
  FOR DELETE TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));

-- profiles (scope to authenticated only – finding: profiles_public_role_policies)
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can view all profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Super admins view all profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (private.is_super_admin(auth.uid()));

-- services
CREATE POLICY "Clinic members can view services" ON public.services
  FOR SELECT TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Admins can insert services" ON public.services
  FOR INSERT TO authenticated
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins can update services" ON public.services
  FOR UPDATE TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins can delete services" ON public.services
  FOR DELETE TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));

-- subscription_payments
CREATE POLICY "Clinic members can view payments" ON public.subscription_payments
  FOR SELECT TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Super admins view all payments" ON public.subscription_payments
  FOR SELECT TO authenticated
  USING (private.is_super_admin(auth.uid()));
CREATE POLICY "Admins can insert payments" ON public.subscription_payments
  FOR INSERT TO authenticated
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins can update payments" ON public.subscription_payments
  FOR UPDATE TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));

-- subscriptions
CREATE POLICY "Clinic members can view subscription" ON public.subscriptions
  FOR SELECT TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Super admins view all subscriptions" ON public.subscriptions
  FOR SELECT TO authenticated
  USING (private.is_super_admin(auth.uid()));
CREATE POLICY "Admins can insert subscription" ON public.subscriptions
  FOR INSERT TO authenticated
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins can update subscription" ON public.subscriptions
  FOR UPDATE TO authenticated
  USING (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (clinic_id = private.get_user_clinic_id(auth.uid()) AND private.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Super admins update all subscriptions" ON public.subscriptions
  FOR UPDATE TO authenticated
  USING (private.is_super_admin(auth.uid()))
  WITH CHECK (private.is_super_admin(auth.uid()));
CREATE POLICY "Super admins delete subscriptions" ON public.subscriptions
  FOR DELETE TO authenticated
  USING (private.is_super_admin(auth.uid()));

-- user_roles
CREATE POLICY "Admins view roles in own clinic" ON public.user_roles
  FOR SELECT TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::public.app_role) AND clinic_id = private.get_user_clinic_id(auth.uid()));
CREATE POLICY "Admins insert roles in own clinic" ON public.user_roles
  FOR INSERT TO authenticated
  WITH CHECK (
    private.has_role(auth.uid(), 'admin'::public.app_role)
    AND clinic_id = private.get_user_clinic_id(auth.uid())
    AND role <> 'super_admin'::public.app_role
  );
-- Guard USING against modifying an existing super_admin row (privilege escalation fix)
CREATE POLICY "Admins update roles in own clinic" ON public.user_roles
  FOR UPDATE TO authenticated
  USING (
    private.has_role(auth.uid(), 'admin'::public.app_role)
    AND clinic_id = private.get_user_clinic_id(auth.uid())
    AND role <> 'super_admin'::public.app_role
  )
  WITH CHECK (
    private.has_role(auth.uid(), 'admin'::public.app_role)
    AND clinic_id = private.get_user_clinic_id(auth.uid())
    AND role <> 'super_admin'::public.app_role
  );
CREATE POLICY "Admins delete roles in own clinic" ON public.user_roles
  FOR DELETE TO authenticated
  USING (
    private.has_role(auth.uid(), 'admin'::public.app_role)
    AND clinic_id = private.get_user_clinic_id(auth.uid())
    AND role <> 'super_admin'::public.app_role
  );
CREATE POLICY "Super admins manage all roles" ON public.user_roles
  FOR ALL TO authenticated
  USING (private.is_super_admin(auth.uid()))
  WITH CHECK (private.is_super_admin(auth.uid()));

-- storage.objects (clinic-logos bucket policies)
CREATE POLICY "Admins upload logos in own clinic folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'clinic-logos'
    AND private.has_role(auth.uid(), 'admin'::public.app_role)
    AND (storage.foldername(name))[1] = (private.get_user_clinic_id(auth.uid()))::text
  );
CREATE POLICY "Admins update logos in own clinic folder" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'clinic-logos'
    AND private.has_role(auth.uid(), 'admin'::public.app_role)
    AND (storage.foldername(name))[1] = (private.get_user_clinic_id(auth.uid()))::text
  )
  WITH CHECK (
    bucket_id = 'clinic-logos'
    AND private.has_role(auth.uid(), 'admin'::public.app_role)
    AND (storage.foldername(name))[1] = (private.get_user_clinic_id(auth.uid()))::text
  );
CREATE POLICY "Admins delete logos in own clinic folder" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'clinic-logos'
    AND private.has_role(auth.uid(), 'admin'::public.app_role)
    AND (storage.foldername(name))[1] = (private.get_user_clinic_id(auth.uid()))::text
  );
