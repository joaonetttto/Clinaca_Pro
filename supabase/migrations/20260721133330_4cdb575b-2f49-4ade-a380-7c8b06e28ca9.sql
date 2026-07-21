-- Remove eventuais duplicatas pré-existentes, mantendo o registro mais antigo por agendamento
DELETE FROM public.financial_records fr
USING public.financial_records fr2
WHERE fr.appointment_id IS NOT NULL
  AND fr.appointment_id = fr2.appointment_id
  AND fr.created_at > fr2.created_at;

-- Índice único parcial: no máximo um registro financeiro por appointment_id (quando não nulo)
CREATE UNIQUE INDEX IF NOT EXISTS financial_records_appointment_unique
  ON public.financial_records (appointment_id)
  WHERE appointment_id IS NOT NULL;