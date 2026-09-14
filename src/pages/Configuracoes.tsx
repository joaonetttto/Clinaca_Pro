import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Settings, Building2, Shield, KeyRound, Bell, Clock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { maskPhone, isValidPhone, onlyDigits } from "@/lib/masks";
import { NotificationPreferencesDialog } from "@/components/NotificationPreferencesDialog";
import { checkPassword, PASSWORD_RULE_TEXT } from "@/lib/password";
import { PasswordStrength } from "@/components/PasswordStrength";

const SEGMENTS = ["Clínica Médica", "Odontologia", "Estética", "Fisioterapia", "Psicologia", "Veterinária", "Outro"];
const WEEKDAYS = [
  { value: 0, label: "Dom" },
  { value: 1, label: "Seg" },
  { value: 2, label: "Ter" },
  { value: 3, label: "Qua" },
  { value: 4, label: "Qui" },
  { value: 5, label: "Sex" },
  { value: 6, label: "Sáb" },
];

function maskCNPJ(v: string) {
  const d = (v || "").replace(/\D/g, "").slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

const Configuracoes = () => {
  const { user, role, clinicId } = useAuth();
  const isAdmin = role === "admin";

  const [openClinic, setOpenClinic] = useState(false);
  const [openSystem, setOpenSystem] = useState(false);
  const [openPerms, setOpenPerms] = useState(false);
  const [openPwd, setOpenPwd] = useState(false);
  const [openNotifPrefs, setOpenNotifPrefs] = useState(false);

  // Clinic data
  const [clinic, setClinic] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);

  const loadAll = async () => {
    if (!clinicId) return;
    const { data: c } = await supabase.from("clinics").select("*").eq("id", clinicId).maybeSingle();
    setClinic(c);
    const { data: s } = await supabase.from("clinic_settings" as any).select("*").eq("clinic_id", clinicId).maybeSingle();
    setSettings(s ?? {
      clinic_id: clinicId,
      opening_time: "08:00",
      closing_time: "18:00",
      working_days: [1, 2, 3, 4, 5],
      default_appointment_duration: 30,
      appointment_interval: 0,
      notify_new_appointment: true,
      notify_cancellation: true,
      notify_reminders: true,
    });
  };

  useEffect(() => { loadAll(); }, [clinicId]);

  const cards = useMemo(() => [
    { icon: Building2, title: "Dados da Clínica", desc: "Nome, contato, endereço, CNPJ e segmento", onClick: () => setOpenClinic(true) },
    { icon: Settings, title: "Sistema", desc: "Horários, duração de consultas e notificações", onClick: () => setOpenSystem(true) },
    { icon: Bell, title: "Notificações", desc: "Habilite ou desabilite alertas e canais", onClick: () => setOpenNotifPrefs(true) },
    { icon: Shield, title: "Permissões", desc: "Controle de acesso por tipo de usuário", onClick: () => setOpenPerms(true) },
    { icon: KeyRound, title: "Alterar Senha", desc: "Atualize sua senha de acesso", onClick: () => setOpenPwd(true) },
  ], []);

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Configurações</h1>
          <p className="text-muted-foreground text-sm">Gerencie as configurações do sistema</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cards.map((item, i) => (
            <Card
              key={i}
              onClick={item.onClick}
              className="hover:shadow-md hover:border-primary/40 transition-all cursor-pointer"
            >
              <CardContent className="p-5 flex items-center gap-4">
                <div className="p-3 rounded-xl bg-primary/10">
                  <item.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-sm text-muted-foreground">{item.desc}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <ClinicDialog open={openClinic} onOpenChange={setOpenClinic} clinic={clinic} isAdmin={isAdmin} onSaved={loadAll} />
      <SystemDialog open={openSystem} onOpenChange={setOpenSystem} settings={settings} clinicId={clinicId} isAdmin={isAdmin} onSaved={loadAll} />
      <PermissionsDialog open={openPerms} onOpenChange={setOpenPerms} />
      <PasswordDialog open={openPwd} onOpenChange={setOpenPwd} />
      <NotificationPreferencesDialog open={openNotifPrefs} onOpenChange={setOpenNotifPrefs} />
    </AppLayout>
  );
};

export default Configuracoes;

/* ---------------- Clinic Dialog ---------------- */
function ClinicDialog({ open, onOpenChange, clinic, isAdmin, onSaved }: any) {
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (clinic) setForm({
      name: clinic.name || "",
      email: clinic.email || "",
      phone: clinic.phone ? maskPhone(clinic.phone) : "",
      address: clinic.address || "",
      cnpj: clinic.cnpj ? maskCNPJ(clinic.cnpj) : "",
      segment: clinic.segment || "",
    });
  }, [clinic, open]);

  const save = async () => {
    if (!form.name?.trim()) return toast.error("Nome é obrigatório");
    if (form.phone && !isValidPhone(form.phone)) return toast.error("Telefone inválido");
    if (form.cnpj && onlyDigits(form.cnpj).length !== 14) return toast.error("CNPJ deve ter 14 dígitos");
    setSaving(true);
    const { error } = await supabase.from("clinics").update({
      name: form.name.trim(),
      phone: form.phone ? onlyDigits(form.phone) : null,
      address: form.address || null,
      cnpj: form.cnpj ? onlyDigits(form.cnpj) : null,
      segment: form.segment || null,
    }).eq("id", clinic.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Dados atualizados");
    onSaved?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Dados da Clínica</DialogTitle>
          <DialogDescription>Informações exibidas em documentos e comunicações.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Nome *</Label>
            <Input value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} disabled={!isAdmin} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>E-mail</Label>
              <Input value={form.email || ""} disabled />
            </div>
            <div className="space-y-1.5">
              <Label>Telefone</Label>
              <Input
                value={form.phone || ""}
                onChange={(e) => setForm({ ...form, phone: maskPhone(e.target.value) })}
                placeholder="(00) 00000-0000"
                disabled={!isAdmin}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>CNPJ</Label>
              <Input
                value={form.cnpj || ""}
                onChange={(e) => setForm({ ...form, cnpj: maskCNPJ(e.target.value) })}
                placeholder="00.000.000/0000-00"
                disabled={!isAdmin}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Segmento</Label>
              <select
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                value={form.segment || ""}
                onChange={(e) => setForm({ ...form, segment: e.target.value })}
                disabled={!isAdmin}
              >
                <option value="">Selecione…</option>
                {SEGMENTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Endereço</Label>
            <Textarea
              value={form.address || ""}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              rows={2}
              disabled={!isAdmin}
            />
          </div>
          {!isAdmin && <p className="text-xs text-muted-foreground">Apenas administradores podem editar.</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Fechar</Button>
          {isAdmin && <Button onClick={save} disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- System Dialog ---------------- */
function SystemDialog({ open, onOpenChange, settings, clinicId, isAdmin, onSaved }: any) {
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (settings) setForm(settings); }, [settings, open]);

  const toggleDay = (d: number) => {
    const days = new Set<number>(form.working_days || []);
    days.has(d) ? days.delete(d) : days.add(d);
    setForm({ ...form, working_days: Array.from(days).sort() });
  };

  const save = async () => {
    if (!clinicId) return;
    if (form.opening_time >= form.closing_time) return toast.error("Horário de abertura deve ser antes do fechamento");
    setSaving(true);
    const payload = {
      clinic_id: clinicId,
      opening_time: form.opening_time,
      closing_time: form.closing_time,
      working_days: form.working_days,
      default_appointment_duration: Number(form.default_appointment_duration),
      appointment_interval: Number(form.appointment_interval),
      notify_new_appointment: !!form.notify_new_appointment,
      notify_cancellation: !!form.notify_cancellation,
      notify_reminders: !!form.notify_reminders,
    };
    const { error } = await supabase.from("clinic_settings" as any).upsert(payload, { onConflict: "clinic_id" });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Configurações salvas");
    onSaved?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Configurações do Sistema</DialogTitle>
          <DialogDescription>Funcionamento da clínica e preferências de notificação.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium"><Clock className="w-4 h-4 text-primary" /> Horário de funcionamento</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Abertura</Label>
                <Input type="time" value={form.opening_time || "08:00"} onChange={(e) => setForm({ ...form, opening_time: e.target.value })} disabled={!isAdmin} />
              </div>
              <div className="space-y-1.5">
                <Label>Fechamento</Label>
                <Input type="time" value={form.closing_time || "18:00"} onChange={(e) => setForm({ ...form, closing_time: e.target.value })} disabled={!isAdmin} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Dias de atendimento</Label>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map((d) => {
                  const active = (form.working_days || []).includes(d.value);
                  return (
                    <button
                      key={d.value}
                      type="button"
                      onClick={() => isAdmin && toggleDay(d.value)}
                      className={`px-3 py-1.5 rounded-md text-xs border transition-colors ${
                        active ? "bg-primary text-primary-foreground border-primary" : "bg-background border-input"
                      } ${!isAdmin ? "opacity-60 cursor-not-allowed" : ""}`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div className="text-sm font-medium">Consultas</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Duração padrão (min)</Label>
                <Input type="number" min={5} step={5} value={form.default_appointment_duration ?? 30}
                  onChange={(e) => setForm({ ...form, default_appointment_duration: e.target.value })} disabled={!isAdmin} />
              </div>
              <div className="space-y-1.5">
                <Label>Intervalo entre consultas (min)</Label>
                <Input type="number" min={0} step={5} value={form.appointment_interval ?? 0}
                  onChange={(e) => setForm({ ...form, appointment_interval: e.target.value })} disabled={!isAdmin} />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium"><Bell className="w-4 h-4 text-primary" /> Notificações</div>
            {[
              { k: "notify_new_appointment", label: "Novos agendamentos" },
              { k: "notify_cancellation", label: "Cancelamentos" },
              { k: "notify_reminders", label: "Lembretes de consultas" },
            ].map((n) => (
              <div key={n.k} className="flex items-center justify-between py-1">
                <Label className="font-normal">{n.label}</Label>
                <Switch
                  checked={!!form[n.k]}
                  onCheckedChange={(v) => setForm({ ...form, [n.k]: v })}
                  disabled={!isAdmin}
                />
              </div>
            ))}
          </section>

          {!isAdmin && <p className="text-xs text-muted-foreground">Apenas administradores podem editar.</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Fechar</Button>
          {isAdmin && <Button onClick={save} disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Permissions Dialog ---------------- */
function PermissionsDialog({ open, onOpenChange }: any) {
  const matrix = [
    { module: "Dashboard", admin: true, medico: true, recep: true },
    { module: "Pacientes", admin: true, medico: true, recep: true },
    { module: "Agenda", admin: true, medico: true, recep: true },
    { module: "Prontuário", admin: true, medico: true, recep: false },
    { module: "Serviços", admin: true, medico: false, recep: false },
    { module: "Financeiro", admin: true, medico: false, recep: false },
    { module: "Relatórios", admin: true, medico: false, recep: false },
    { module: "Usuários", admin: true, medico: false, recep: false },
    { module: "Identidade Visual", admin: true, medico: false, recep: false },
    { module: "Configurações", admin: true, medico: false, recep: false },
  ];
  const Cell = ({ ok }: { ok: boolean }) => (
    <Badge variant={ok ? "default" : "secondary"} className={ok ? "" : "opacity-60"}>
      {ok ? "Acesso" : "—"}
    </Badge>
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Permissões por tipo de usuário</DialogTitle>
          <DialogDescription>Visão geral do que cada perfil pode acessar no sistema.</DialogDescription>
        </DialogHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted-foreground border-b">
                <th className="py-2 font-medium">Módulo</th>
                <th className="py-2 font-medium">Administrador</th>
                <th className="py-2 font-medium">Médico</th>
                <th className="py-2 font-medium">Recepcionista</th>
              </tr>
            </thead>
            <tbody>
              {matrix.map((r) => (
                <tr key={r.module} className="border-b last:border-0">
                  <td className="py-2 font-medium">{r.module}</td>
                  <td className="py-2"><Cell ok={r.admin} /></td>
                  <td className="py-2"><Cell ok={r.medico} /></td>
                  <td className="py-2"><Cell ok={r.recep} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Password Dialog ---------------- */
function PasswordDialog({ open, onOpenChange }: any) {
  const [pwd, setPwd] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const check = checkPassword(pwd);
    if (!check.valid) return toast.error(check.error!);
    if (pwd !== confirm) return toast.error("As senhas não conferem");
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password: pwd });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Senha atualizada");
    setPwd(""); setConfirm("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Alterar senha</DialogTitle>
          <DialogDescription>Defina uma nova senha pessoal de acesso. {PASSWORD_RULE_TEXT}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Nova senha</Label>
            <Input type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} minLength={8} />
            <PasswordStrength value={pwd} />
          </div>
          <div className="space-y-1.5">
            <Label>Confirmar nova senha</Label>
            <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={8} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={save} disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
