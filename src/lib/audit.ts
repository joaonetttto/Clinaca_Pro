import { supabase } from "@/integrations/supabase/client";

/**
 * Registra no log de auditoria a visualização de um prontuário.
 * Falhas são silenciosas para não interromper a rotina clínica.
 */
export async function logMedicalRecordView(params: {
  clinicId: string | null;
  userId: string | null;
  patientId: string;
  recordId?: string | null;
}) {
  const { clinicId, userId, patientId, recordId } = params;
  if (!clinicId || !userId) return;
  try {
    await supabase.from("audit_logs").insert({
      clinic_id: clinicId,
      user_id: userId,
      table_name: "medical_records",
      record_id: recordId ?? null,
      action: "view",
      changed_fields: { patient_id: patientId },
    });
  } catch {
    /* noop */
  }
}
