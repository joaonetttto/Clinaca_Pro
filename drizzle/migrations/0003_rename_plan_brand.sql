ALTER TABLE public.subscriptions ALTER COLUMN plan SET DEFAULT 'ClinicaPro';
UPDATE public.subscriptions SET plan = 'ClinicaPro' WHERE plan = 'ClinicPro';