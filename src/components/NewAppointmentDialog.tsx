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
    appointment_date: defaultDate || new Date().toISOString().split("T")[0],
    appointment_time: "08:00",
    notes: "",
  });

  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const { data: patients = [] } = useQuery({
    queryKey: ["patients-list", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from("patients")
        .select("id, full_name")
        .eq("clinic_id", clinicId)
        .order("full_name");
      return data ?? [];
    },
    enabled: !!clinicId && open,
  });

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
      appointment_date: form.appointment_date,
      appointment_time: form.appointment_time,
      notes: form.notes || null,
      created_by_user_id: user.id,
      status: "agendado",
    });
    setLoading(false);
    if (error) {
      toast({ title: "Erro ao agendar", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Agendamento criado com sucesso!" });
    queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
    queryClient.invalidateQueries({ queryKey: ["today-appointments"] });
    setForm({ patient_id: "", appointment_date: form.appointment_date, appointment_time: "08:00", notes: "" });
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
      <DialogContent className="max-w-md">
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
                {patients.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {patients.length === 0 && (
              <p className="text-xs text-muted-foreground mt-1">Cadastre um paciente primeiro.</p>
            )}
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
