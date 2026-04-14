
-- Create clinic_branding table
CREATE TABLE public.clinic_branding (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID NOT NULL UNIQUE,
  logo_url TEXT,
  primary_color TEXT NOT NULL DEFAULT '#1E3A8A',
  secondary_color TEXT NOT NULL DEFAULT '#10B981',
  theme TEXT NOT NULL DEFAULT 'light',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.clinic_branding ENABLE ROW LEVEL SECURITY;

-- All clinic members can view branding (needed to apply it)
CREATE POLICY "Clinic members can view branding"
ON public.clinic_branding FOR SELECT
TO authenticated
USING (clinic_id = get_user_clinic_id(auth.uid()));

-- Only admins can insert
CREATE POLICY "Admins can insert branding"
ON public.clinic_branding FOR INSERT
TO authenticated
WITH CHECK (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role));

-- Only admins can update
CREATE POLICY "Admins can update branding"
ON public.clinic_branding FOR UPDATE
TO authenticated
USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role));

-- Trigger for updated_at
CREATE TRIGGER update_clinic_branding_updated_at
BEFORE UPDATE ON public.clinic_branding
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_trigger();

-- Storage bucket for logos
INSERT INTO storage.buckets (id, name, public) VALUES ('clinic-logos', 'clinic-logos', true);

-- Public read access
CREATE POLICY "Public can view logos"
ON storage.objects FOR SELECT
USING (bucket_id = 'clinic-logos');

-- Admins can upload logos
CREATE POLICY "Admins can upload logos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'clinic-logos' AND has_role(auth.uid(), 'admin'::app_role));

-- Admins can update logos
CREATE POLICY "Admins can update logos"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'clinic-logos' AND has_role(auth.uid(), 'admin'::app_role));
