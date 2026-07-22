import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Plus, Check, ChevronsUpDown, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { maskCPF } from "@/lib/masks";
import { useSubscriptionGuard } from "@/hooks/useSubscriptionGuard";
import { notify, createAppointmentReminders } from "@/lib/notifications";

interface Props {
  defaultDate?: string;
}

function timeToMinutes(time: string): number {
  const [h, m] = (time || "00:00").split(":").map(Number);
  return h * 60 + m;
}

export function NewAppointmentDialog({ defaultDate }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [patientPickerOpen, setPatientPickerOpen] = useState(false);
  const [doctorPickerOpen, setDoctorPickerOpen] = useState(false);
  const { clinicId, user } = useAuth();
  const queryClient = useQueryClient();
  const { guard, canCreate } = useSubscriptionGuard();

  const [form, setForm] = useState({
    patient_id: "",
    doctor_id: "",
    service_id: "",
    appointment_date: defaultDate || new Date().toISOString().split("T")[0],
    appointment_time: "08:00",
    status: "agendado",
    notes: "",
  });

  const [servicePrice, setServicePrice] = useState<string>("");
  const [serviceDuration, setServiceDuration] = useState<number>(30);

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

  // Conflict detection: fetch same-day appointments for the selected doctor
  const { data: doctorDayAppointments = [] } = useQuery({
    queryKey: ["doctor-day-appointments", clinicId, form.doctor_id, form.appointment_date],
    queryFn: async () => {
      if (!clinicId || !form.doctor_id) return [];
      const { data } = await supabase
        .from("appointments")
        .select("id, appointment_time, status, services(duration_minutes)")
        .eq("clinic_id", clinicId)
        .eq("doctor_id", form.doctor_id)
        .eq("appointment_date", form.appointment_date)
        .neq("status", "cancelado");
      return data ?? [];
    },
    enabled: !!clinicId && !!form.doctor_id && open,
  });

  const conflictInfo = useMemo(() => {
    if (!form.doctor_id || !form.appointment_time) return null;
    const newStart = timeToMinutes(form.appointment_time);
    const newEnd = newStart + (serviceDuration || 30);
    for (const a of doctorDayAppointments as any[]) {
      const aStart = timeToMinutes(a.appointment_time);
      const aDur = a.services?.duration_minutes || 30;
      const aEnd = aStart + aDur;
      if (newStart < aEnd && aStart < newEnd) {
        return { time: a.appointment_time?.slice(0, 5), duration: aDur };
      }
    }
    return null;
  }, [doctorDayAppointments, form.doctor_id, form.appointment_time, serviceDuration]);

  const handleServiceChange = (serviceId: string) => {
    set("service_id", serviceId);
    const svc = services.find((s: any) => s.id === serviceId);
    setServicePrice(svc?.price != null ? String(svc.price) : "");
    setServiceDuration(svc?.duration_minutes ?? 30);
  };

  const selectedPatient = patients.find((p: any) => p.id === form.patient_id);
  const selectedDoctor = doctors.find((d: any) => d.user_id === form.doctor_id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guard("criar agendamentos")) return;
    if (!clinicId || !user) return;
    if (!form.patient_id) {
      toast({ title: "Selecione um paciente", variant: "destructive" });
      return;
    }
    // Block scheduling in the past (date+time compared against now, local time)
    const scheduledAt = new Date(`${form.appointment_date}T${form.appointment_time}`);
    if (!isNaN(scheduledAt.getTime()) && scheduledAt.getTime() < Date.now()) {
      toast({
        title: "Data/horário no passado",
        description: "Escolha uma data e horário futuros para o agendamento.",
        variant: "destructive",
      });
      return;
    }
    if (conflictInfo) {
      toast({
        title: "Conflito de horário",
        description: `Este profissional já tem agendamento às ${conflictInfo.time} (${conflictInfo.duration}min). Escolha outro horário.`,
        variant: "destructive",
      });
      return;
    }
    setLoading(true);
    const { data: created, error } = await supabase.from("appointments").insert({
      clinic_id: clinicId,
      patient_id: form.patient_id,
      doctor_id: form.doctor_id || null,
      service_id: form.service_id || null,
      appointment_date: form.appointment_date,
      appointment_time: form.appointment_time,
      notes: form.notes || null,
      created_by_user_id: user.id,
      status: form.status,
    }).select("id").maybeSingle();
    setLoading(false);
    if (error) {
      toast({ title: "Erro ao agendar", description: error.message, variant: "destructive" });
      return;
    }
    // Notificação + lembretes automáticos
    const patientName = selectedPatient?.full_name ?? "Paciente";
    notify({
      clinicId,
      type: "appointment",
      title: "Novo agendamento criado",
      message: `${patientName} — ${form.appointment_date} às ${form.appointment_time}`,
      link: "/agenda",
      prefKey: "notify_new_appointment",
    });
    if (created?.id) {
      createAppointmentReminders({
        clinicId,
        patientId: form.patient_id,
        appointmentId: created.id,
        appointmentDate: form.appointment_date,
        appointmentTime: form.appointment_time,
      });
    }
    toast({ title: "Agendamento criado com sucesso!" });
    queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
    queryClient.invalidateQueries({ queryKey: ["today-appointments"] });
    setForm({ patient_id: "", doctor_id: "", service_id: "", appointment_date: form.appointment_date, appointment_time: "08:00", status: "agendado", notes: "" });
    setServicePrice("");
    setServiceDuration(30);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2" disabled={!canCreate} title={!canCreate ? "Assinatura vencida — renove para agendar" : ""}>
          <Plus className="w-4 h-4" />
          Novo Agendamento
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo Agendamento</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Patient search */}
          <div>
            <Label>Paciente *</Label>
            <Popover open={patientPickerOpen} onOpenChange={setPatientPickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  role="combobox"
                  className="w-full justify-between font-normal"
                >
                  {selectedPatient ? (selectedPatient as any).full_name : "Buscar paciente..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                <Command
                  filter={(value, search) => {
                    return value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0;
                  }}
                >
                  <CommandInput placeholder="Digite o nome ou CPF..." />
                  <CommandList>
                    <CommandEmpty>Nenhum paciente encontrado.</CommandEmpty>
                    <CommandGroup>
                      {patients.map((p: any) => (
                        <CommandItem
                          key={p.id}
                          value={`${p.full_name} ${p.cpf ?? ""}`}
                          onSelect={() => {
                            set("patient_id", p.id);
                            setPatientPickerOpen(false);
                          }}
                        >
                          <Check className={cn("mr-2 h-4 w-4", form.patient_id === p.id ? "opacity-100" : "opacity-0")} />
                          <span className="flex-1">{p.full_name}</span>
                          {p.cpf && <span className="text-xs text-muted-foreground ml-2">{maskCPF(p.cpf)}</span>}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {/* Doctor search */}
          <div>
            <Label>Profissional (Médico)</Label>
            <Popover open={doctorPickerOpen} onOpenChange={setDoctorPickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  role="combobox"
                  className="w-full justify-between font-normal"
                >
                  {selectedDoctor ? (selectedDoctor as any).full_name : "Buscar profissional..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Digite o nome..." />
                  <CommandList>
                    <CommandEmpty>Nenhum profissional encontrado.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        value="__none__"
                        onSelect={() => {
                          set("doctor_id", "");
                          setDoctorPickerOpen(false);
                        }}
                      >
                        <Check className={cn("mr-2 h-4 w-4", !form.doctor_id ? "opacity-100" : "opacity-0")} />
                        <span className="text-muted-foreground">Sem profissional</span>
                      </CommandItem>
                      {doctors.map((d: any) => (
                        <CommandItem
                          key={d.user_id}
                          value={d.full_name}
                          onSelect={() => {
                            set("doctor_id", d.user_id);
                            setDoctorPickerOpen(false);
                          }}
                        >
                          <Check className={cn("mr-2 h-4 w-4", form.doctor_id === d.user_id ? "opacity-100" : "opacity-0")} />
                          {d.full_name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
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
              <Label htmlFor="apt_price">Valor (R$)</Label>
              <Input
                id="apt_price"
                type="number"
                step="0.01"
                min="0"
                placeholder="0,00"
                value={servicePrice}
                onChange={(e) => setServicePrice(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="apt_date">Data *</Label>
              <Input id="apt_date" type="date" min={new Date().toISOString().split("T")[0]} value={form.appointment_date} onChange={(e) => set("appointment_date", e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="apt_time">Horário *</Label>
              <Input id="apt_time" type="time" value={form.appointment_time} onChange={(e) => set("appointment_time", e.target.value)} required />
            </div>
          </div>

          {conflictInfo && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-sm text-destructive">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div>
                <strong>Conflito de horário:</strong> este profissional já possui agendamento às {conflictInfo.time} ({conflictInfo.duration}min). Escolha outro horário.
              </div>
            </div>
          )}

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
            <Button type="submit" disabled={loading || !!conflictInfo}>{loading ? "Salvando..." : "Agendar"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
