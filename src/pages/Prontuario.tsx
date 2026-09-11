import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { ClipboardList, Pill, Paperclip, Stethoscope, Plus, Search, ChevronDown, ChevronRight, User, Check, ChevronsUpDown, Calendar as CalendarIcon, Pencil, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { AppLayout } from "@/components/AppLayout";
import { EditMedicalRecordDialog } from "@/components/EditMedicalRecordDialog";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { maskCPF, onlyDigits } from "@/lib/masks";
import { logMedicalRecordView } from "@/lib/audit";
import { cn } from "@/lib/utils";
import { useSubscriptionGuard } from "@/hooks/useSubscriptionGuard";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { EmptyState } from "@/components/EmptyState";

const Prontuario = () => {
  const { clinicId, user } = useAuth();
  const queryClient = useQueryClient();
  const { guard, canCreate } = useSubscriptionGuard();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedPatients, setExpandedPatients] = useState<Set<string>>(new Set());
  const [editRecord, setEditRecord] = useState<any | null>(null);
  const [patientPopoverOpen, setPatientPopoverOpen] = useState(false);

  const [form, setForm] = useState({
    patient_id: "",
    service_id: "",
    diagnosis: "",
    prescription: "",
    notes: "",
  });

  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const { data: records = [], isLoading } = useQuery({
    queryKey: ["medical-records", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from("medical_records")
        .select("*, patients(full_name, cpf), services(name)")
        .eq("clinic_id", clinicId)
        .order("record_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (!data) return [];
      const doctorIds = [...new Set(data.map((r) => r.doctor_id).filter(Boolean))];
      let doctorMap: Record<string, string> = {};
      if (doctorIds.length > 0) {
        const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", doctorIds);
        if (profiles) doctorMap = Object.fromEntries(profiles.map((p) => [p.user_id, p.full_name]));
      }
      return data.map((r) => ({ ...r, doctor_name: doctorMap[r.doctor_id] || "—" }));
    },
    enabled: !!clinicId,
  });

  const { data: patients = [] } = useQuery({
    queryKey: ["patients-list-prontuario", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase.from("patients").select("id, full_name, cpf").eq("clinic_id", clinicId).order("full_name");
      return data ?? [];
    },
    enabled: !!clinicId,
  });

  const { data: services = [] } = useQuery({
    queryKey: ["active-services-prontuario", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase.from("services").select("id, name").eq("clinic_id", clinicId).eq("is_active", true).order("name");
      return data ?? [];
    },
    enabled: !!clinicId && open,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guard("criar prontuários")) return;
    if (!clinicId || !user || !form.patient_id) return;
    setSaving(true);
    const { error } = await supabase.from("medical_records").insert({
      clinic_id: clinicId,
      patient_id: form.patient_id,
      doctor_id: user.id,
      service_id: form.service_id || null,
      diagnosis: form.diagnosis || null,
      prescription: form.prescription || null,
      notes: form.notes || null,
    });
    setSaving(false);
    if (error) { toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Prontuário registrado!" });
    queryClient.invalidateQueries({ queryKey: ["medical-records"] });
    setForm({ patient_id: "", service_id: "", diagnosis: "", prescription: "", notes: "" });
    setOpen(false);
  };

  const filtered = records.filter((r: any) => {
    const q = search.toLowerCase();
    const qDigits = onlyDigits(search);
    return (
      (r.patients?.full_name || "").toLowerCase().includes(q) ||
      (qDigits && (r.patients?.cpf || "").includes(qDigits))
    );
  });

  const groupedByPatient = useMemo(() => {
    const groups: Record<string, { name: string; records: any[] }> = {};
    filtered.forEach((r: any) => {
      const pid = r.patient_id;
      if (!groups[pid]) groups[pid] = { name: r.patients?.full_name || "Paciente", records: [] };
      groups[pid].records.push(r);
    });
    // records already sorted desc; ensure chronological per patient (most recent first)
    return Object.entries(groups).sort((a, b) => a[1].name.localeCompare(b[1].name));
  }, [filtered]);

  const togglePatient = (pid: string) => {
    setExpandedPatients((prev) => {
      const next = new Set(prev);
      if (next.has(pid)) {
        next.delete(pid);
      } else {
        next.add(pid);
        logMedicalRecordView({ clinicId, userId: user?.id ?? null, patientId: pid });
      }
      return next;
    });
  };

  const selectedPatient = patients.find((p: any) => p.id === form.patient_id);

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Prontuário Eletrônico</h1>
            <p className="text-muted-foreground text-sm">Histórico clínico organizado por paciente</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2" disabled={!canCreate} title={!canCreate ? "Assinatura vencida — renove para criar" : ""}><Plus className="w-4 h-4" />Novo Registro</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Novo Registro de Prontuário</DialogTitle></DialogHeader>
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <Label>Paciente *</Label>
                  <Popover open={patientPopoverOpen} onOpenChange={setPatientPopoverOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        className={cn("w-full justify-between font-normal", !form.patient_id && "text-muted-foreground")}
                      >
                        {selectedPatient ? selectedPatient.full_name : "Buscar paciente por nome ou CPF..."}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                      <Command
                        filter={(value, search) => {
                          const v = value.toLowerCase();
                          const s = search.toLowerCase();
                          const sd = onlyDigits(search);
                          if (v.includes(s)) return 1;
                          if (sd && v.replace(/\D/g, "").includes(sd)) return 1;
                          return 0;
                        }}
                      >
                        <CommandInput placeholder="Digite nome ou CPF..." />
                        <CommandList>
                          <CommandEmpty>Nenhum paciente encontrado.</CommandEmpty>
                          <CommandGroup>
                            {patients.map((p: any) => (
                              <CommandItem
                                key={p.id}
                                value={`${p.full_name} ${p.cpf || ""}`}
                                onSelect={() => {
                                  set("patient_id", p.id);
                                  setPatientPopoverOpen(false);
                                }}
                              >
                                <Check className={cn("mr-2 h-4 w-4", form.patient_id === p.id ? "opacity-100" : "opacity-0")} />
                                <div className="flex flex-col">
                                  <span>{p.full_name}</span>
                                  {p.cpf && <span className="text-xs text-muted-foreground">CPF: {maskCPF(p.cpf)}</span>}
                                </div>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
                <div>
                  <Label>Serviço Realizado</Label>
                  <Select value={form.service_id} onValueChange={(v) => set("service_id", v)}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {services.map((s: any) => (<SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Diagnóstico</Label>
                  <Textarea value={form.diagnosis} onChange={(e) => set("diagnosis", e.target.value)} rows={2} />
                </div>
                <div>
                  <Label>Prescrição</Label>
                  <Textarea value={form.prescription} onChange={(e) => set("prescription", e.target.value)} rows={2} />
                </div>
                <div>
                  <Label>Observações</Label>
                  <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                  <Button type="submit" disabled={saving || !form.patient_id}>{saving ? "Salvando..." : "Salvar"}</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar por nome ou CPF..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>

        {isLoading ? (
          <LoadingSkeleton variant="list" rows={4} />
        ) : groupedByPatient.length === 0 ? (
          <Card>
            <CardContent className="p-0">
              <EmptyState
                icon={search ? Search : ClipboardList}
                title={search ? "Nenhum registro encontrado" : "Nenhum registro no prontuário"}
                description={
                  search
                    ? `Não localizamos prontuários para "${search}". Tente buscar por outro nome ou CPF.`
                    : "Registre o primeiro atendimento para começar o histórico clínico dos pacientes."
                }
                actionLabel={search ? "Limpar busca" : undefined}
                onAction={search ? () => setSearch("") : undefined}
              />
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {groupedByPatient.map(([pid, group]) => {
              const last = group.records[0];
              const total = group.records.length;
              return (
                <Card key={pid}>
                  <Collapsible open={expandedPatients.has(pid)} onOpenChange={() => togglePatient(pid)}>
                    <CollapsibleTrigger asChild>
                      <CardHeader className="pb-3 cursor-pointer hover:bg-muted/30 transition-colors">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                              <User className="w-5 h-5 text-primary" />
                            </div>
                            <div className="min-w-0">
                              <CardTitle className="text-base font-semibold truncate">{group.name}</CardTitle>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground mt-1">
                                <span className="flex items-center gap-1"><FileText className="w-3 h-3" />{total} atendimento{total !== 1 ? "s" : ""}</span>
                                <span className="flex items-center gap-1"><CalendarIcon className="w-3 h-3" />Última: {new Date(last.record_date).toLocaleDateString("pt-BR")}</span>
                                <span className="flex items-center gap-1"><Stethoscope className="w-3 h-3" />{last.doctor_name}</span>
                              </div>
                            </div>
                          </div>
                          {expandedPatients.has(pid) ? <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" /> : <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
                        </div>
                      </CardHeader>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <CardContent className="pt-0">
                        <div className="relative pl-6 border-l-2 border-border space-y-4">
                          {group.records.map((record: any, i: number) => (
                            <motion.div
                              key={record.id}
                              initial={{ opacity: 0, x: -8 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: i * 0.04 }}
                              className="relative"
                            >
                              <div className="absolute -left-[25px] top-2 w-3 h-3 rounded-full bg-primary border-2 border-background" />
                              <div className="p-3 rounded-lg border bg-card hover:shadow-sm transition-shadow">
                                <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                                  <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                                    <span className="font-medium text-foreground">{new Date(record.record_date).toLocaleDateString("pt-BR")}</span>
                                    <span>·</span>
                                    <span className="flex items-center gap-1"><Stethoscope className="w-3 h-3" />{record.doctor_name}</span>
                                    {record.services?.name && (
                                      <>
                                        <span>·</span>
                                        <Badge variant="secondary" className="text-[10px]">{record.services.name}</Badge>
                                      </>
                                    )}
                                  </div>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-xs gap-1"
                                    onClick={() => setEditRecord(record)}
                                  >
                                    <Pencil className="w-3 h-3" />Editar
                                  </Button>
                                </div>
                                <div className="space-y-2">
                                  {record.diagnosis && (
                                    <div className="flex items-start gap-2">
                                      <ClipboardList className="w-3.5 h-3.5 text-accent mt-0.5 flex-shrink-0" />
                                      <div>
                                        <p className="text-[10px] font-medium text-muted-foreground uppercase">Diagnóstico</p>
                                        <p className="text-sm whitespace-pre-wrap">{record.diagnosis}</p>
                                      </div>
                                    </div>
                                  )}
                                  {record.prescription && (
                                    <div className="flex items-start gap-2">
                                      <Pill className="w-3.5 h-3.5 text-info mt-0.5 flex-shrink-0" />
                                      <div>
                                        <p className="text-[10px] font-medium text-muted-foreground uppercase">Prescrição</p>
                                        <p className="text-sm whitespace-pre-wrap">{record.prescription}</p>
                                      </div>
                                    </div>
                                  )}
                                  {record.notes && (
                                    <div className="flex items-start gap-2">
                                      <Paperclip className="w-3.5 h-3.5 text-warning mt-0.5 flex-shrink-0" />
                                      <div>
                                        <p className="text-[10px] font-medium text-muted-foreground uppercase">Observações</p>
                                        <p className="text-sm whitespace-pre-wrap">{record.notes}</p>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      </CardContent>
                    </CollapsibleContent>
                  </Collapsible>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <EditMedicalRecordDialog record={editRecord} open={!!editRecord} onOpenChange={(v) => !v && setEditRecord(null)} />
    </AppLayout>
  );
};

export default Prontuario;
