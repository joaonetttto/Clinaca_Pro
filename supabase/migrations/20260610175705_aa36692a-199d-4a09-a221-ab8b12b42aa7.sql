
-- Add super_admin to enum (must commit before use)
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'super_admin';

-- Add blocked flag to clinics
ALTER TABLE public.clinics ADD COLUMN IF NOT EXISTS blocked BOOLEAN NOT NULL DEFAULT FALSE;
