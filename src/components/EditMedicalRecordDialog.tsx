import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";

interface Props {
  record: any | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function EditMedicalRecordDialog({ record, open, onOpenChange }: Props) {
  const { clinicId } = useAuth();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    record_date: "",
    service_id: "",
    diagnosis: "",
    prescription: "",
    notes: "",
  });

  useEffect(() => {
    if (record) {
      setForm({
        record_date: record.record_date || "",
        service_id: record.service_id || "",
        diagnosis: record.diagnosis || "",
        prescription: record.prescription || "",
        notes: record.notes || "",
      });
    }
  }, [record]);

  const { data: services = [] } = useQuery({
    queryKey: ["active-services-edit-record", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase.from("services").select("id, name").eq("clinic_id", clinicId).eq("is_active", true).order("name");
      return data ?? [];
    },
    enabled: !!clinicId && open,
  });

  const set = (f: string, v: string) => setForm((s) => ({ ...s, [f]: v }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record?.id) return;
    setSaving(true);
    const { error } = await supabase
      .from("medical_records")
      .update({
        record_date: form.record_date,
        service_id: form.service_id || null,
        diagnosis: form.diagnosis || null,
        prescription: form.prescription || null,
        notes: form.notes || null,
      })
      .eq("id", record.id).eq("clinic_id", clinicId!);
    setSaving(false);
    if (error) { toast({ title: "Erro ao atualizar", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Registro atualizado!" });
    queryClient.invalidateQueries({ queryKey: ["medical-records"] });
    queryClient.invalidateQueries({ queryKey: ["patient-medical-records"] });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Editar Registro</DialogTitle></DialogHeader>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label>Data</Label>
            <Input type="date" value={form.record_date} onChange={(e) => set("record_date", e.target.value)} />
          </div>
          <div>
            <Label>Serviço</Label>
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
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
