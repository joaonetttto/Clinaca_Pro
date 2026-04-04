import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { FileText, ClipboardList, Pill, Paperclip, Stethoscope, Plus, Search, ChevronDown, ChevronRight, User } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";

const Prontuario = () => {
  const { clinicId, user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedPatients, setExpandedPatients] = useState<Set<string>>(new Set());

  const [form, setForm] = useState({
    patient_id: "",
    appointment_id: "",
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
        .select("*, patients(full_name), services(name)")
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
      const { data } = await supabase.from("patients").select("id, full_name").eq("clinic_id", clinicId).order("full_name");
      return data ?? [];
    },
    enabled: !!clinicId && open,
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
    if (!clinicId || !user || !form.patient_id) return;
    setSaving(true);
    const { error } = await supabase.from("medical_records").insert({
      clinic_id: clinicId,
      patient_id: form.patient_id,
      doctor_id: user.id,
      appointment_id: form.appointment_id || null,
      service_id: form.service_id || null,
      diagnosis: form.diagnosis || null,
      prescription: form.prescription || null,
      notes: form.notes || null,
    });
    setSaving(false);
    if (error) { toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Prontuário registrado!" });
    queryClient.invalidateQueries({ queryKey: ["medical-records"] });
    setForm({ patient_id: "", appointment_id: "", service_id: "", diagnosis: "", prescription: "", notes: "" });
    setOpen(false);
  };

  const filtered = records.filter((r: any) =>
    (r.patients?.full_name || "").toLowerCase().includes(search.toLowerCase())
  );

  // Group by patient for timeline view
  const groupedByPatient = useMemo(() => {
    const groups: Record<string, { name: string; records: any[] }> = {};
    filtered.forEach((r: any) => {
      const pid = r.patient_id;
      if (!groups[pid]) groups[pid] = { name: r.patients?.full_name || "Paciente", records: [] };
      groups[pid].records.push(r);
    });
    return Object.entries(groups).sort((a, b) => a[1].name.localeCompare(b[1].name));
  }, [filtered]);

  const togglePatient = (pid: string) => {
    setExpandedPatients((prev) => {
      const next = new Set(prev);
      if (next.has(pid)) next.delete(pid); else next.add(pid);
      return next;
    });
  };

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Prontuário Eletrônico</h1>
            <p className="text-muted-foreground text-sm">Registro completo de atendimentos agrupado por paciente</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2"><Plus className="w-4 h-4" />Novo Registro</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Novo Registro de Prontuário</DialogTitle></DialogHeader>
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <Label>Paciente *</Label>
                  <Select value={form.patient_id} onValueChange={(v) => set("patient_id", v)}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {patients.map((p: any) => (<SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>))}
                    </SelectContent>
                  </Select>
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
                  <Button type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar por paciente..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground text-center py-8">Carregando...</p>
        ) : groupedByPatient.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Nenhum registro encontrado.</p>
        ) : (
          <div className="space-y-3">
            {groupedByPatient.map(([pid, group]) => (
              <Card key={pid}>
                <Collapsible open={expandedPatients.has(pid)} onOpenChange={() => togglePatient(pid)}>
                  <CollapsibleTrigger asChild>
                    <CardHeader className="pb-3 cursor-pointer hover:bg-muted/30 transition-colors">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base font-semibold flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <User className="w-4 h-4 text-primary" />
                          </div>
                          {group.name}
                          <Badge variant="secondary" className="text-[10px] ml-2">{group.records.length} registro(s)</Badge>
                        </CardTitle>
                        {expandedPatients.has(pid) ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                      </div>
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="pt-0">
                      {/* Timeline */}
                      <div className="relative pl-6 border-l-2 border-border space-y-4">
                        {group.records.map((record: any, i: number) => (
                          <motion.div
                            key={record.id}
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.05 }}
                            className="relative"
                          >
                            {/* Timeline dot */}
                            <div className="absolute -left-[25px] top-1 w-3 h-3 rounded-full bg-primary border-2 border-background" />

                            <div className="p-3 rounded-lg border bg-card hover:shadow-sm transition-shadow">
                              <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                  <span className="font-medium text-foreground">{new Date(record.record_date).toLocaleDateString("pt-BR")}</span>
                                  <span>·</span>
                                  <span>{record.doctor_name}</span>
                                </div>
                                {record.services?.name && (
                                  <Badge variant="secondary" className="text-[10px]">
                                    <Stethoscope className="w-3 h-3 mr-1" />{record.services.name}
                                  </Badge>
                                )}
                              </div>
                              <div className="space-y-2">
                                {record.diagnosis && (
                                  <div className="flex items-start gap-2">
                                    <ClipboardList className="w-3.5 h-3.5 text-accent mt-0.5 flex-shrink-0" />
                                    <div>
                                      <p className="text-[10px] font-medium text-muted-foreground">Diagnóstico</p>
                                      <p className="text-sm">{record.diagnosis}</p>
                                    </div>
                                  </div>
                                )}
                                {record.prescription && (
                                  <div className="flex items-start gap-2">
                                    <Pill className="w-3.5 h-3.5 text-info mt-0.5 flex-shrink-0" />
                                    <div>
                                      <p className="text-[10px] font-medium text-muted-foreground">Prescrição</p>
                                      <p className="text-sm">{record.prescription}</p>
                                    </div>
                                  </div>
                                )}
                                {record.notes && (
                                  <div className="flex items-start gap-2">
                                    <Paperclip className="w-3.5 h-3.5 text-warning mt-0.5 flex-shrink-0" />
                                    <div>
                                      <p className="text-[10px] font-medium text-muted-foreground">Observações</p>
                                      <p className="text-sm">{record.notes}</p>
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
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default Prontuario;
