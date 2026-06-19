import { supabase } from "@/integrations/supabase/client";

export type NotificationType = "appointment" | "financial" | "alert" | "info";

export type NotificationPrefKey =
  | "notify_new_patient"
  | "notify_new_appointment"
  | "notify_appointment_cancelled"
  | "notify_payment_received"
  | "notify_subscription_expiring"
  | "notify_subscription_expired"
  | "notify_system_alerts";

interface NotifyArgs {
  clinicId: string;
  type: NotificationType;
  title: string;
  message?: string;
  link?: string;
  prefKey: NotificationPrefKey;
  /** "clinic" = all users of the clinic, or a specific userId */
  recipients?: "clinic" | string;
}

/**
 * Cria notificações no sistema, respeitando as preferências de cada usuário.
 * Estrutura preparada para futura integração com WhatsApp, e-mail e SMS
 * (campos channel_* na tabela notification_preferences).
 */
export async function notify(args: NotifyArgs) {
  const { clinicId, type, title, message, link, prefKey, recipients = "clinic" } = args;

  // Resolve recipients
  let userIds: string[] = [];
  if (recipients === "clinic") {
    const { data } = await supabase
      .from("profiles")
      .select("user_id")
      .eq("clinic_id", clinicId);
    userIds = (data ?? []).map((p: any) => p.user_id).filter(Boolean);
  } else {
    userIds = [recipients];
  }
  if (!userIds.length) return;

  // Filter by preferences
  const { data: prefs } = await supabase
    .from("notification_preferences" as any)
    .select(`user_id, ${prefKey}, channel_system`)
    .in("user_id", userIds);

  const prefMap = new Map<string, any>((prefs ?? []).map((p: any) => [p.user_id, p]));
  const allowed = userIds.filter((uid) => {
    const p = prefMap.get(uid);
    if (!p) return true; // default: enabled
    return p[prefKey] !== false && p.channel_system !== false;
  });
  if (!allowed.length) return;

  await supabase.from("notifications").insert(
    allowed.map((uid) => ({
      clinic_id: clinicId,
      user_id: uid,
      type,
      title,
      message: message ?? null,
      link: link ?? null,
      is_read: false,
    }))
  );
}

/**
 * Cria lembretes automáticos para um paciente.
 * Por enquanto apenas registra no banco (canal "system").
 * Estrutura pronta para futura integração com WhatsApp/E-mail/SMS.
 */
export async function createAppointmentReminders(args: {
  clinicId: string;
  patientId: string;
  appointmentId: string;
  appointmentDate: string;
  appointmentTime: string;
}) {
  const { clinicId, patientId, appointmentId, appointmentDate, appointmentTime } = args;
  const apptDateTime = new Date(`${appointmentDate}T${appointmentTime}`);
  const before24h = new Date(apptDateTime.getTime() - 24 * 3600 * 1000);

  await supabase.from("patient_reminders" as any).insert([
    {
      clinic_id: clinicId,
      patient_id: patientId,
      appointment_id: appointmentId,
      reminder_type: "confirmation",
      channel: "system",
      status: "pending",
      scheduled_for: new Date().toISOString(),
      message: "Confirme sua consulta agendada.",
    },
    {
      clinic_id: clinicId,
      patient_id: patientId,
      appointment_id: appointmentId,
      reminder_type: "24h_before",
      channel: "system",
      status: "pending",
      scheduled_for: before24h.toISOString(),
      message: "Lembrete: sua consulta é amanhã.",
    },
  ]);
}

export async function cancelAppointmentReminders(appointmentId: string) {
  await supabase
    .from("patient_reminders" as any)
    .update({ status: "cancelled" })
    .eq("appointment_id", appointmentId)
    .eq("status", "pending");
}
