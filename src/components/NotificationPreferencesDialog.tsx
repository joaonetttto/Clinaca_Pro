import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Bell, Mail, MessageCircle, Smartphone } from "lucide-react";

const ALERT_TYPES = [
  { key: "notify_new_patient", label: "Novo paciente cadastrado" },
  { key: "notify_new_appointment", label: "Novo agendamento criado" },
  { key: "notify_appointment_cancelled", label: "Consulta cancelada" },
  { key: "notify_payment_received", label: "Pagamento realizado" },
  { key: "notify_subscription_expiring", label: "Assinatura próxima do vencimento" },
  { key: "notify_subscription_expired", label: "Assinatura vencida" },
  { key: "notify_system_alerts", label: "Alertas importantes do sistema" },
];

const CHANNELS = [
  { key: "channel_system", label: "Sistema", icon: Bell, available: true },
  { key: "channel_email", label: "E-mail", icon: Mail, available: false },
  { key: "channel_whatsapp", label: "WhatsApp", icon: MessageCircle, available: false },
  { key: "channel_sms", label: "SMS", icon: Smartphone, available: false },
];

const DEFAULTS: Record<string, boolean> = {
  notify_new_patient: true,
  notify_new_appointment: true,
  notify_appointment_cancelled: true,
  notify_payment_received: true,
  notify_subscription_expiring: true,
  notify_subscription_expired: true,
  notify_system_alerts: true,
  channel_system: true,
  channel_email: false,
  channel_whatsapp: false,
  channel_sms: false,
};

export function NotificationPreferencesDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState<Record<string, boolean>>(DEFAULTS);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !user) return;
    (async () => {
      const { data } = await supabase
        .from("notification_preferences" as any)
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data) {
        const merged = { ...DEFAULTS };
        Object.keys(DEFAULTS).forEach((k) => {
          if ((data as any)[k] !== undefined) merged[k] = (data as any)[k];
        });
        setPrefs(merged);
      } else {
        setPrefs(DEFAULTS);
      }
    })();
  }, [open, user]);

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("notification_preferences" as any)
      .upsert({ user_id: user.id, ...prefs }, { onConflict: "user_id" });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Preferências salvas");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Preferências de Notificação</DialogTitle>
          <DialogDescription>
            Escolha quais alertas você deseja receber e por quais canais.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <section>
            <h3 className="text-sm font-semibold mb-2">Tipos de alerta</h3>
            <div className="space-y-2 rounded-lg border p-3">
              {ALERT_TYPES.map((t) => (
                <div key={t.key} className="flex items-center justify-between py-1.5">
                  <span className="text-sm">{t.label}</span>
                  <Switch
                    checked={!!prefs[t.key]}
                    onCheckedChange={(v) => setPrefs((p) => ({ ...p, [t.key]: v }))}
                  />
                </div>
              ))}
            </div>
          </section>

          <section>
            <h3 className="text-sm font-semibold mb-2">Canais de envio</h3>
            <div className="space-y-2 rounded-lg border p-3">
              {CHANNELS.map(({ key, label, icon: Icon, available }) => (
                <div key={key} className="flex items-center justify-between py-1.5">
                  <span className="text-sm flex items-center gap-2">
                    <Icon className="w-4 h-4 text-muted-foreground" />
                    {label}
                    {!available && (
                      <Badge variant="secondary" className="text-[10px]">
                        em breve
                      </Badge>
                    )}
                  </span>
                  <Switch
                    checked={!!prefs[key]}
                    disabled={!available}
                    onCheckedChange={(v) => setPrefs((p) => ({ ...p, [key]: v }))}
                  />
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              E-mail, WhatsApp e SMS estarão disponíveis em breve via integração com gateway de
              mensagens.
            </p>
          </section>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Salvando..." : "Salvar preferências"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
