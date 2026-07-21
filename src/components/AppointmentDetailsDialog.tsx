import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Check, ChevronsUpDown, AlertTriangle, User, Stethoscope, Calendar, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { notify, cancelAppointmentReminders } from "@/lib/notifications";

interface Props {
  appointment: any | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const statusBadge: Record<string, string> = {
  agendado: "bg-info/15 text-info border-info/30",
  confirmado: "bg-primary/15 text-primary border-primary/30",
  concluido: "bg-success/15 text-success border-success/30",
  cancelado: "bg-destructive/15 text-destructive border-destructive/30",
};

function timeToMinutes(time: string): number {
  const [h, m] = (time || "00:00").split(":").map(Number);
  return h * 60 + m;
}

export function AppointmentDetailsDialog({ appointment, open, onOpenChange }: Props) {
  const { clinicId, role } = useAuth();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [doctorPickerOpen, setDoctorPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const canEdit = role === "admin" || role === "medico" || role === "recepcionista";

  const [form, setForm] = useState({
    doctor_id: "",
    service_id: "",
    appointment_date: "",
    appointment_time: "",
    status: "agendado",
    notes: "",
    price: "",
  });

  useEffect(() => {
    if (appointment) {
      setForm({
        doctor_id: appointment.doctor_id ?? "",
        service_id: appointment.service_id ?? "",
        appointment_date: appointment.appointment_date ?? "",
        appointment_time: appointment.appointment_time?.slice(0, 5) ?? "",
        status: appointment.status ?? "agendado",
        notes: appointment.notes ?? "",
        price: appointment.services?.price != null ? String(appointment.services.price) : "",
      });
      setEditing(false);
    }
  }, [appointment]);

  const { data: doctors = [] } = useQuery({
    queryKey: ["doctors-list", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data: roles } = await supabase.from("user_roles").select("user_id").eq("clinic_id", clinicId).eq("role", "medico");
      if (!roles?.length) return [];
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", roles.map(r => r.user_id));
      return profiles ?? [];
    },
    enabled: !!clinicId && open,
  });

  const { data: services = [] } = useQuery({
    queryKey: ["active-services", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase.from("services").select("id, name, price, duration_minutes").eq("clinic_id", clinicId).eq("is_active", true).order("name");
      return data ?? [];
    },
    enabled: !!clinicId && open,
  });

  const { data: doctorDayAppointments = [] } = useQuery({
    queryKey: ["doctor-day-appointments-edit", clinicId, form.doctor_id, form.appointment_date, appointment?.id],
    queryFn: async () => {
      if (!clinicId || !form.doctor_id) return [];
      const { data } = await supabase
        .from("appointments")
        .select("id, appointment_time, status, services(duration_minutes)")
        .eq("clinic_id", clinicId)
        .eq("doctor_id", form.doctor_id)
        .eq("appointment_date", form.appointment_date)
        .neq("status", "cancelado");
      return (data ?? []).filter((a: any) => a.id !== appointment?.id);
    },
    enabled: !!clinicId && !!form.doctor_id && editing && open,
  });

  const selectedService = services.find((s: any) => s.id === form.service_id);
  const serviceDuration = selectedService?.duration_minutes ?? 30;

  const conflictInfo = useMemo(() => {
    if (!editing || !form.doctor_id || !form.appointment_time) return null;
    const newStart = timeToMinutes(form.appointment_time);
    const newEnd = newStart + serviceDuration;
    for (const a of doctorDayAppointments as any[]) {
      const aStart = timeToMinutes(a.appointment_time);
      const aDur = a.services?.duration_minutes || 30;
      if (newStart < aStart + aDur && aStart < newEnd) {
        return { time: a.appointment_time?.slice(0, 5), duration: aDur };
      }
    }
    return null;
  }, [doctorDayAppointments, form, serviceDuration, editing]);

  const selectedDoctor = doctors.find((d: any) => d.user_id === form.doctor_id);

  if (!appointment) return null;

  const handleSave = async () => {
    if (conflictInfo) {
      toast({ title: "Conflito de horário", description: `Profissional ocupado às ${conflictInfo.time}.`, variant: "destructive" });
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("appointments").update({
      doctor_id: form.doctor_id || null,
      service_id: form.service_id || null,
      appointment_date: form.appointment_date,
      appointment_time: form.appointment_time,
      status: form.status,
      notes: form.notes || null,
    }).eq("id", appointment.id).eq("clinic_id", clinicId!);

    if (error) {
      setSaving(false);
      toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" });
      return;
    }

    // If completed and price provided, create financial record (only if not exists)
    if (form.status === "concluido" && form.price && Number(form.price) > 0) {
      const { data: existing } = await supabase.from("financial_records").select("id").eq("clinic_id", clinicId!).eq("appointment_id", appointment.id).limit(1);
      if (!existing?.length) {
        await supabase.from("financial_records").insert({
          clinic_id: clinicId!,
          patient_id: appointment.patient_id,
          appointment_id: appointment.id,
          amount: Number(form.price),
          type: "receita",
          description: selectedService?.name || appointment.services?.name || "Consulta",
          payment_status: "pendente",
          record_date: form.appointment_date,
        });
        queryClient.invalidateQueries({ queryKey: ["financial-month"] });
        queryClient.invalidateQueries({ queryKey: ["month-revenue"] });
      }
    }

    setSaving(false);
    queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
    queryClient.invalidateQueries({ queryKey: ["today-appointments"] });
    toast({ title: "Agendamento atualizado!" });
    setEditing(false);
    onOpenChange(false);
  };

  const handleQuickStatus = async (newStatus: string) => {
    const { error } = await supabase.from("appointments").update({ status: newStatus }).eq("id", appointment.id).eq("clinic_id", clinicId!);
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    if (newStatus === "concluido" && appointment.services?.price) {
      const { data: existing } = await supabase.from("financial_records").select("id").eq("clinic_id", clinicId!).eq("appointment_id", appointment.id).limit(1);
      if (!existing?.length) {
        await supabase.from("financial_records").insert({
          clinic_id: clinicId!,
          patient_id: appointment.patient_id,
          appointment_id: appointment.id,
          amount: appointment.services.price,
          type: "receita",
          description: appointment.services?.name || "Consulta",
          payment_status: "pendente",
          record_date: appointment.appointment_date,
        });
        queryClient.invalidateQueries({ queryKey: ["financial-month"] });
      }
    }
    queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
    toast({ title: `Status atualizado para "${newStatus}"` });
    setForm((f) => ({ ...f, status: newStatus }));
  };

  const handleCancel = async () => {
    const { error } = await supabase.from("appointments").update({ status: "cancelado" }).eq("id", appointment.id).eq("clinic_id", clinicId!);
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    cancelAppointmentReminders(appointment.id);
    notify({
      clinicId: clinicId!,
      type: "appointment",
      title: "Consulta cancelada",
      message: `${appointment.patients?.full_name ?? "Paciente"} — ${appointment.appointment_date} ${appointment.appointment_time}`,
      link: "/agenda",
      prefKey: "notify_appointment_cancelled",
    });
    queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
    toast({ title: "Agendamento cancelado" });
    setConfirmCancelOpen(false);
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              Detalhes do Agendamento
              <Badge variant="outline" className={cn("border", statusBadge[form.status])}>
                {form.status}
              </Badge>
            </DialogTitle>
          </DialogHeader>

          {!editing ? (
            <div className="space-y-4">
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-muted-foreground" />
                  <span className="font-medium">{appointment.patients?.full_name || "Paciente"}</span>
                </div>
                {appointment.doctor_name && (
                  <div className="flex items-center gap-2">
                    <Stethoscope className="w-4 h-4 text-muted-foreground" />
                    <span>{appointment.doctor_name}</span>
                  </div>
                )}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <span>{new Date(appointment.appointment_date + "T00:00:00").toLocaleDateString("pt-BR")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                    <span className="font-mono">{appointment.appointment_time?.slice(0, 5)}</span>
                  </div>
                </div>
                {appointment.services?.name && (
                  <div className="flex items-center justify-between p-3 rounded-md bg-muted/50">
                    <div>
                      <p className="font-medium">{appointment.services.name}</p>
                      {appointment.services.duration_minutes && (
                        <p className="text-xs text-muted-foreground">{appointment.services.duration_minutes} min</p>
                      )}
                    </div>
                    {appointment.services.price != null && (
                      <span className="font-semibold">R$ {Number(appointment.services.price).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                    )}
                  </div>
                )}
                {appointment.notes && (
                  <div className="p-3 rounded-md bg-muted/50">
                    <p className="text-xs text-muted-foreground mb-1">Observações</p>
                    <p>{appointment.notes}</p>
                  </div>
                )}
              </div>

              {canEdit && (
                <div>
                  <Label className="text-xs text-muted-foreground">Alterar status rapidamente</Label>
                  <Select value={form.status} onValueChange={handleQuickStatus}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="agendado">Agendado</SelectItem>
                      <SelectItem value="confirmado">Confirmado</SelectItem>
                      <SelectItem value="concluido">Concluído</SelectItem>
                      <SelectItem value="cancelado">Cancelado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <DialogFooter className="gap-2 sm:gap-2">
                {canEdit && form.status !== "cancelado" && (
                  <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setConfirmCancelOpen(true)}>
                    Cancelar agendamento
                  </Button>
                )}
                {canEdit && (
                  <Button onClick={() => setEditing(true)}>Editar</Button>
                )}
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <Label>Profissional</Label>
                <Popover open={doctorPickerOpen} onOpenChange={setDoctorPickerOpen}>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="outline" role="combobox" className="w-full justify-between font-normal">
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
                          <CommandItem value="__none__" onSelect={() => { setForm(f => ({ ...f, doctor_id: "" })); setDoctorPickerOpen(false); }}>
                            <Check className={cn("mr-2 h-4 w-4", !form.doctor_id ? "opacity-100" : "opacity-0")} />
                            <span className="text-muted-foreground">Sem profissional</span>
                          </CommandItem>
                          {doctors.map((d: any) => (
                            <CommandItem key={d.user_id} value={d.full_name} onSelect={() => { setForm(f => ({ ...f, doctor_id: d.user_id })); setDoctorPickerOpen(false); }}>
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
                  <Select value={form.service_id} onValueChange={(v) => {
                    const svc = services.find((s: any) => s.id === v);
                    setForm(f => ({ ...f, service_id: v, price: svc?.price != null ? String(svc.price) : f.price }));
                  }}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {services.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Valor (R$)</Label>
                  <Input type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm(f => ({ ...f, price: e.target.value }))} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Data</Label>
                  <Input type="date" value={form.appointment_date} onChange={(e) => setForm(f => ({ ...f, appointment_date: e.target.value }))} />
                </div>
                <div>
                  <Label>Horário</Label>
                  <Input type="time" value={form.appointment_time} onChange={(e) => setForm(f => ({ ...f, appointment_time: e.target.value }))} />
                </div>
              </div>

              {conflictInfo && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-sm text-destructive">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <div><strong>Conflito:</strong> profissional ocupado às {conflictInfo.time} ({conflictInfo.duration}min).</div>
                </div>
              )}

              <div>
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm(f => ({ ...f, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="agendado">Agendado</SelectItem>
                    <SelectItem value="confirmado">Confirmado</SelectItem>
                    <SelectItem value="concluido">Concluído</SelectItem>
                    <SelectItem value="cancelado">Cancelado</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Observações</Label>
                <Textarea value={form.notes} onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} />
              </div>

              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={() => setEditing(false)}>Cancelar edição</Button>
                <Button onClick={handleSave} disabled={saving || !!conflictInfo}>{saving ? "Salvando..." : "Salvar alterações"}</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmCancelOpen} onOpenChange={setConfirmCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar agendamento?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação irá marcar o agendamento como cancelado. Você poderá reativá-lo depois alterando o status.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={handleCancel} className="bg-destructive hover:bg-destructive/90">
              Sim, cancelar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
