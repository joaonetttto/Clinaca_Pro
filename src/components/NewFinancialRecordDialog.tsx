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

export function NewFinancialRecordDialog() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const { clinicId } = useAuth();
  const queryClient = useQueryClient();

  const [form, setForm] = useState({
    type: "receita",
    amount: "",
    description: "",
    patient_id: "",
    payment_method: "",
    payment_status: "pendente",
    record_date: new Date().toISOString().split("T")[0],
    installments: "1",
  });

  const set = (f: string, v: string) => setForm((p) => ({ ...p, [f]: v }));

  const { data: patients = [] } = useQuery({
    queryKey: ["patients-fin", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase.from("patients").select("id, full_name").eq("clinic_id", clinicId).order("full_name");
      return data ?? [];
    },
    enabled: !!clinicId && open,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId || !form.amount) return;
    setLoading(true);

    const totalAmount = parseFloat(form.amount);
    const installments = parseInt(form.installments) || 1;

    if (installments > 1) {
      const perInstallment = Math.round((totalAmount / installments) * 100) / 100;
      const records = Array.from({ length: installments }, (_, i) => {
        const date = new Date(form.record_date);
        date.setMonth(date.getMonth() + i);
        return {
          clinic_id: clinicId,
          type: form.type,
          amount: i === installments - 1 ? totalAmount - perInstallment * (installments - 1) : perInstallment,
          description: `${form.description || "—"} (${i + 1}/${installments})`,
          patient_id: form.patient_id || null,
          payment_method: form.payment_method || null,
          payment_status: form.payment_status,
          record_date: date.toISOString().split("T")[0],
          installments,
          installment_number: i + 1,
        };
      });
      const { error } = await supabase.from("financial_records").insert(records);
      if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); setLoading(false); return; }
    } else {
      const { error } = await supabase.from("financial_records").insert({
        clinic_id: clinicId,
        type: form.type,
        amount: totalAmount,
        description: form.description || null,
        patient_id: form.patient_id || null,
        payment_method: form.payment_method || null,
        payment_status: form.payment_status,
        record_date: form.record_date,
      });
      if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); setLoading(false); return; }
    }

    toast({ title: "Registro financeiro criado!" });
    queryClient.invalidateQueries({ queryKey: ["financial-month"] });
    queryClient.invalidateQueries({ queryKey: ["month-revenue"] });
    setForm({ type: "receita", amount: "", description: "", patient_id: "", payment_method: "", payment_status: "pendente", record_date: new Date().toISOString().split("T")[0], installments: "1" });
    setLoading(false);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2"><Plus className="w-4 h-4" />Novo Registro</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Novo Registro Financeiro</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Tipo *</Label>
              <Select value={form.type} onValueChange={(v) => set("type", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="receita">Receita</SelectItem>
                  <SelectItem value="despesa">Despesa</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Valor (R$) *</Label>
              <Input type="number" step="0.01" min="0.01" value={form.amount} onChange={(e) => set("amount", e.target.value)} required />
            </div>
          </div>
          <div>
            <Label>Paciente</Label>
            <Select value={form.patient_id} onValueChange={(v) => set("patient_id", v)}>
              <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
              <SelectContent>
                {patients.map((p: any) => (<SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Forma de Pagamento</Label>
              <Select value={form.payment_method} onValueChange={(v) => set("payment_method", v)}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="dinheiro">Dinheiro</SelectItem>
                  <SelectItem value="pix">PIX</SelectItem>
                  <SelectItem value="cartao_credito">Cartão Crédito</SelectItem>
                  <SelectItem value="cartao_debito">Cartão Débito</SelectItem>
                  <SelectItem value="boleto">Boleto</SelectItem>
                  <SelectItem value="transferencia">Transferência</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={form.payment_status} onValueChange={(v) => set("payment_status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pago">Pago</SelectItem>
                  <SelectItem value="pendente">Pendente</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Data</Label>
              <Input type="date" value={form.record_date} onChange={(e) => set("record_date", e.target.value)} />
            </div>
            <div>
              <Label>Parcelas</Label>
              <Input type="number" min="1" max="24" value={form.installments} onChange={(e) => set("installments", e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Descrição</Label>
            <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={2} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={loading}>{loading ? "Salvando..." : "Salvar"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
