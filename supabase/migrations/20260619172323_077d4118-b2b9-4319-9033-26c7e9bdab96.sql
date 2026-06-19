
-- 1. Hide clinics.password_hash from authenticated clients (service_role still has access)
REVOKE SELECT (password_hash) ON public.clinics FROM authenticated;
REVOKE SELECT (password_hash) ON public.clinics FROM anon;

-- 2. Scope user_roles admin management to same clinic, and block granting super_admin
DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;

CREATE POLICY "Admins view roles in own clinic"
ON public.user_roles FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  AND clinic_id = public.get_user_clinic_id(auth.uid())
);

CREATE POLICY "Admins insert roles in own clinic"
ON public.user_roles FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role)
  AND clinic_id = public.get_user_clinic_id(auth.uid())
  AND role <> 'super_admin'::app_role
);

CREATE POLICY "Admins update roles in own clinic"
ON public.user_roles FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  AND clinic_id = public.get_user_clinic_id(auth.uid())
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role)
  AND clinic_id = public.get_user_clinic_id(auth.uid())
  AND role <> 'super_admin'::app_role
);

CREATE POLICY "Admins delete roles in own clinic"
ON public.user_roles FOR DELETE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  AND clinic_id = public.get_user_clinic_id(auth.uid())
  AND role <> 'super_admin'::app_role
);

CREATE POLICY "Super admins manage all roles"
ON public.user_roles FOR ALL
TO authenticated
USING (public.is_super_admin(auth.uid()))
WITH CHECK (public.is_super_admin(auth.uid()));

-- 3. Remove patients/appointments from realtime publication (no channel-level auth)
ALTER PUBLICATION supabase_realtime DROP TABLE public.patients;
ALTER PUBLICATION supabase_realtime DROP TABLE public.appointments;

-- 4. Storage policies: scope logos to the admin's own clinic folder; drop broad public listing
DROP POLICY IF EXISTS "Admins can upload logos" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update logos" ON storage.objects;
DROP POLICY IF EXISTS "Public can view logos" ON storage.objects;

CREATE POLICY "Admins upload logos in own clinic folder"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'clinic-logos'
  AND public.has_role(auth.uid(), 'admin'::app_role)
  AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
);

CREATE POLICY "Admins update logos in own clinic folder"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'clinic-logos'
  AND public.has_role(auth.uid(), 'admin'::app_role)
  AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
)
WITH CHECK (
  bucket_id = 'clinic-logos'
  AND public.has_role(auth.uid(), 'admin'::app_role)
  AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
);

CREATE POLICY "Admins delete logos in own clinic folder"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'clinic-logos'
  AND public.has_role(auth.uid(), 'admin'::app_role)
  AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
);

-- Note: public bucket files remain accessible via direct public CDN URLs (getPublicUrl),
-- but enumeration via list() is now blocked because no broad SELECT policy exists.

-- 5. Revoke EXECUTE on internal SECURITY DEFINER helpers from clients
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_user_clinic_id(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_user_role(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_super_admin(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_trigger() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- get_user_role is called from client (AuthContext.rpc("get_user_role")); keep EXECUTE for authenticated only
GRANT EXECUTE ON FUNCTION public.get_user_role(uuid) TO authenticated;
