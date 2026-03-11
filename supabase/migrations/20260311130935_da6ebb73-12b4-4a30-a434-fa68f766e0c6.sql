
-- Clinics table
CREATE TABLE public.clinics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.clinics ENABLE ROW LEVEL SECURITY;

-- Add clinic_id to profiles
ALTER TABLE public.profiles ADD COLUMN clinic_id uuid REFERENCES public.clinics(id);

-- Add clinic_id to user_roles
ALTER TABLE public.user_roles ADD COLUMN clinic_id uuid REFERENCES public.clinics(id);

-- Patients table
CREATE TABLE public.patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid REFERENCES public.clinics(id) NOT NULL,
  full_name text NOT NULL,
  phone text,
  email text,
  cpf text,
  birth_date date,
  address text,
  insurance text,
  allergies text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;

-- Appointments table
CREATE TABLE public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid REFERENCES public.clinics(id) NOT NULL,
  patient_id uuid REFERENCES public.patients(id) NOT NULL,
  doctor_id uuid,
  appointment_date date NOT NULL,
  appointment_time time NOT NULL,
  status text NOT NULL DEFAULT 'agendado',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- Financial records table
CREATE TABLE public.financial_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid REFERENCES public.clinics(id) NOT NULL,
  patient_id uuid REFERENCES public.patients(id),
  amount numeric(10,2) NOT NULL,
  type text NOT NULL DEFAULT 'receita',
  description text,
  payment_method text,
  record_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.financial_records ENABLE ROW LEVEL SECURITY;

-- Helper function to get user's clinic_id
CREATE OR REPLACE FUNCTION public.get_user_clinic_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT clinic_id FROM public.profiles WHERE user_id = _user_id LIMIT 1
$$;

-- Update trigger for patients
CREATE TRIGGER update_patients_updated_at
  BEFORE UPDATE ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_trigger();

-- RLS Policies for clinics
CREATE POLICY "Users can view own clinic" ON public.clinics
  FOR SELECT TO authenticated
  USING (id = public.get_user_clinic_id(auth.uid()));

-- RLS Policies for patients (all clinic members can CRUD)
CREATE POLICY "Clinic members can view patients" ON public.patients
  FOR SELECT TO authenticated
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Clinic members can insert patients" ON public.patients
  FOR INSERT TO authenticated
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Clinic members can update patients" ON public.patients
  FOR UPDATE TO authenticated
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

-- RLS Policies for appointments (all clinic members can CRUD)
CREATE POLICY "Clinic members can view appointments" ON public.appointments
  FOR SELECT TO authenticated
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Clinic members can insert appointments" ON public.appointments
  FOR INSERT TO authenticated
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Clinic members can update appointments" ON public.appointments
  FOR UPDATE TO authenticated
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

-- RLS Policies for financial_records (only admin)
CREATE POLICY "Admins can view financial records" ON public.financial_records
  FOR SELECT TO authenticated
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert financial records" ON public.financial_records
  FOR INSERT TO authenticated
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update financial records" ON public.financial_records
  FOR UPDATE TO authenticated
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'admin'));

-- Enable realtime for key tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.patients;
ALTER PUBLICATION supabase_realtime ADD TABLE public.appointments;
