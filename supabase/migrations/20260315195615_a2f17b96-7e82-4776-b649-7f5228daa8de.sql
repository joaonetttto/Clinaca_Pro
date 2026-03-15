
ALTER TABLE public.patients ADD COLUMN created_by_user_id uuid REFERENCES auth.users(id);
ALTER TABLE public.appointments ADD COLUMN created_by_user_id uuid REFERENCES auth.users(id);
