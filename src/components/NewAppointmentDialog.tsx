import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";

interface Props {
  defaultDate?: string;
}

export function NewAppointmentDialog({ defaultDate }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const { clinicId, user } = useAuth();
  const queryClient = useQueryClient();

  const [form, setForm] = useState({
    patient_id: "",
    doctor_id: "",
    service_id: "",
    appointment_date: defaultDate || new Date().toISOString().split("T")[0],
    appointment_time: "08:00",
    status: "agendado",
    notes: "",
  });

  const [servicePrice, setServicePrice] = useState<number | null>(null);

  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const { data: patients = [] } = useQuery({
    queryKey: ["patients-list", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from("patients")
        .select("id, full_name, cpf")
        .eq("clinic_id", clinicId)
        .order("full_name");
      return data ?? [];
    },
    enabled: !!clinicId && open,
  });

  const { data: doctors = [] } = useQuery({
    queryKey: ["doctors-list", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("clinic_id", clinicId)
        .eq("role", "medico");
      if (!roles || roles.length === 0) return [];
      const userIds = roles.map((r) => r.user_id);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", userIds);
      return profiles ?? [];
    },
    enabled: !!clinicId && open,
  });

  const { data: services = [] } = useQuery({
    queryKey: ["active-services", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from("services")
        .select("id, name, price, duration_minutes")
        .eq("clinic_id", clinicId)
        .eq("is_active", true)
        .order("name");
      return data ?? [];
    },
    enabled: !!clinicId && open,
  });

  const handleServiceChange = (serviceId: string) => {
    set("service_id", serviceId);
    const svc = services.find((s: any) => s.id === serviceId);
    setServicePrice(svc?.price != null ? Number(svc.price) : null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId || !user) return;
    if (!form.patient_id) {
      toast({ title: "Selecione um paciente", variant: "destructive" });
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("appointments").insert({
      clinic_id: clinicId,
      patient_id: form.patient_id,
      doctor_id: form.doctor_id || null,
      service_id: form.service_id || null,
      appointment_date: form.appointment_date,
      appointment_time: form.appointment_time,
      notes: form.notes || null,
      created_by_user_id: user.id,
      status: form.status,
    });
    setLoading(false);
    if (error) {
      toast({ title: "Erro ao agendar", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Agendamento criado com sucesso!" });
    queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
    queryClient.invalidateQueries({ queryKey: ["today-appointments"] });
    setForm({ patient_id: "", doctor_id: "", service_id: "", appointment_date: form.appointment_date, appointment_time: "08:00", status: "agendado", notes: "" });
    setServicePrice(null);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="w-4 h-4" />
          Novo Agendamento
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo Agendamento</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Paciente *</Label>
            <Select value={form.patient_id} onValueChange={(v) => set("patient_id", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o paciente" />
              </SelectTrigger>
              <SelectContent>
                {patients.map((p: any) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.full_name}{p.cpf ? ` (${p.cpf})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Profissional (Médico)</Label>
            <Select value={form.doctor_id} onValueChange={(v) => set("doctor_id", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o profissional" />
              </SelectTrigger>
              <SelectContent>
                {doctors.map((d: any) => (
                  <SelectItem key={d.user_id} value={d.user_id}>{d.full_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Serviço</Label>
              <Select value={form.service_id} onValueChange={handleServiceChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {services.map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Valor (R$)</Label>
              <Input
                type="text"
                value={servicePrice != null ? `R$ ${servicePrice.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—"}
                disabled
                className="bg-muted"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="apt_date">Data *</Label>
              <Input id="apt_date" type="date" value={form.appointment_date} onChange={(e) => set("appointment_date", e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="apt_time">Horário *</Label>
              <Input id="apt_time" type="time" value={form.appointment_time} onChange={(e) => set("appointment_time", e.target.value)} required />
            </div>
          </div>

          <div>
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => set("status", v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="agendado">Agendado</SelectItem>
                <SelectItem value="confirmado">Confirmado</SelectItem>
                <SelectItem value="concluido">Concluído</SelectItem>
                <SelectItem value="cancelado">Cancelado</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="apt_notes">Observações</Label>
            <Textarea id="apt_notes" value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={loading}>{loading ? "Salvando..." : "Agendar"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
