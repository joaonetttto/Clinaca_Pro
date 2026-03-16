
-- Add segment to clinics
ALTER TABLE public.clinics ADD COLUMN IF NOT EXISTS segment text DEFAULT null;

-- Create services table
CREATE TABLE public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid REFERENCES public.clinics(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  price numeric DEFAULT null,
  duration_minutes integer DEFAULT null,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view services"
  ON public.services FOR SELECT TO authenticated
  USING (clinic_id = get_user_clinic_id(auth.uid()));

CREATE POLICY "Admins can insert services"
  ON public.services FOR INSERT TO authenticated
  WITH CHECK (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update services"
  ON public.services FOR UPDATE TO authenticated
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete services"
  ON public.services FOR DELETE TO authenticated
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'admin'));

-- Add service_id to appointments
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS service_id uuid REFERENCES public.services(id) DEFAULT null;

-- Add payment_status to financial_records
ALTER TABLE public.financial_records ADD COLUMN IF NOT EXISTS payment_status text DEFAULT 'pendente';
ALTER TABLE public.financial_records ADD COLUMN IF NOT EXISTS appointment_id uuid REFERENCES public.appointments(id) DEFAULT null;

-- Create medical_records table for prontuário
CREATE TABLE public.medical_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid REFERENCES public.clinics(id) ON DELETE CASCADE NOT NULL,
  patient_id uuid REFERENCES public.patients(id) ON DELETE CASCADE NOT NULL,
  appointment_id uuid REFERENCES public.appointments(id) DEFAULT null,
  service_id uuid REFERENCES public.services(id) DEFAULT null,
  doctor_id uuid NOT NULL,
  record_date date NOT NULL DEFAULT CURRENT_DATE,
  diagnosis text,
  prescription text,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.medical_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Doctors and admins can view medical records"
  ON public.medical_records FOR SELECT TO authenticated
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'medico')));

CREATE POLICY "Doctors can insert medical records"
  ON public.medical_records FOR INSERT TO authenticated
  WITH CHECK (clinic_id = get_user_clinic_id(auth.uid()) AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'medico')));

CREATE POLICY "Doctors can update medical records"
  ON public.medical_records FOR UPDATE TO authenticated
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'medico')));
