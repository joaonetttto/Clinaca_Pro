import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Plus, Check, ChevronsUpDown, TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { redactCPF, onlyDigits } from "@/lib/masks";
import { usePatientSearch } from "@/hooks/usePatientSearch";
import { notify } from "@/lib/notifications";
import { useClinicDoctors } from "@/hooks/useClinicDoctors";

// Currency helpers (BRL)
const maskBRL = (v: string) => {
  const d = onlyDigits(v).slice(0, 12);
  if (!d) return "";
  const n = parseInt(d, 10) / 100;
  return n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
const parseBRL = (v: string) => {
  const d = onlyDigits(v);
  return d ? parseInt(d, 10) / 100 : 0;
};
const fmtBRL = (n: number) => `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function NewFinancialRecordDialog() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [patientPickerOpen, setPatientPickerOpen] = useState(false);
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
    doctor_id: "",
  });

  const set = (f: string, v: string) => setForm((p) => ({ ...p, [f]: v }));

  const [patientSearch, setPatientSearch] = useState("");
  const [selectedPatientInfo, setSelectedPatientInfo] = useState<any | null>(null);
  const { patients, isSearching } = usePatientSearch(clinicId, patientSearch, open);
  const { data: doctors = [] } = useClinicDoctors(clinicId, open);
  const doctorId = form.type === "receita" && form.doctor_id ? form.doctor_id : null;

  const selectedPatient = selectedPatientInfo ?? patients.find((p: any) => p.id === form.patient_id);
  const totalAmount = parseBRL(form.amount);
  const installments = Math.max(1, parseInt(form.installments) || 1);
  const perInstallment = useMemo(() => (installments > 1 ? totalAmount / installments : totalAmount), [totalAmount, installments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId) return;
    if (!totalAmount || totalAmount <= 0) {
      toast({ title: "Valor inválido", description: "Informe um valor maior que zero.", variant: "destructive" });
      return;
    }
    setLoading(true);

    if (installments > 1) {
      // Cent-based distribution avoids leftover/missing cents in the total.
      const totalCents = Math.round(totalAmount * 100);
      const baseCents = Math.floor(totalCents / installments);
      const remainder = totalCents - baseCents * installments;
      const records = Array.from({ length: installments }, (_, i) => {
        const date = new Date(form.record_date);
        date.setMonth(date.getMonth() + i);
        const cents = baseCents + (i < remainder ? 1 : 0);
        return {
          clinic_id: clinicId,
          type: form.type,
          amount: cents / 100,
          description: `${form.description || "—"} (${i + 1}/${installments})`,
          patient_id: form.patient_id || null,
          payment_method: form.payment_method || null,
          payment_status: form.payment_status,
          record_date: date.toISOString().split("T")[0],
          installments,
          installment_number: i + 1,
          doctor_id: doctorId,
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
        doctor_id: doctorId,
      });
      if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); setLoading(false); return; }
    }

    if (form.payment_status === "pago") {
      notify({
        clinicId,
        type: "financial",
        title: "Pagamento realizado",
        message: `${form.description || "Registro financeiro"} — R$ ${totalAmount.toFixed(2)}`,
        link: "/financeiro",
        prefKey: "notify_payment_received",
      });
    }
    toast({ title: "Registro financeiro criado!" });
    queryClient.invalidateQueries({ queryKey: ["financial-records"] });
    queryClient.invalidateQueries({ queryKey: ["financial-month"] });
    queryClient.invalidateQueries({ queryKey: ["month-revenue"] });
    setForm({ type: "receita", amount: "", description: "", patient_id: "", payment_method: "", payment_status: "pendente", record_date: new Date().toISOString().split("T")[0], installments: "1", doctor_id: "" });
    setSelectedPatientInfo(null);
    setPatientSearch("");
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
          {/* Type toggle */}
          <div>
            <Label>Tipo *</Label>
            <div className="grid grid-cols-2 gap-2 mt-1">
              <Button
                type="button"
                variant={form.type === "receita" ? "default" : "outline"}
                onClick={() => set("type", "receita")}
                className={cn("gap-2", form.type === "receita" && "bg-success text-success-foreground hover:bg-success/90")}
              >
                <TrendingUp className="w-4 h-4" /> Receita
              </Button>
              <Button
                type="button"
                variant={form.type === "despesa" ? "default" : "outline"}
                onClick={() => setForm((p) => ({ ...p, type: "despesa", doctor_id: "" }))}
                className={cn("gap-2", form.type === "despesa" && "bg-destructive text-destructive-foreground hover:bg-destructive/90")}
              >
                <TrendingDown className="w-4 h-4" /> Despesa
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Valor (R$) *</Label>
              <Input
                inputMode="numeric"
                placeholder="0,00"
                value={form.amount}
                onChange={(e) => set("amount", maskBRL(e.target.value))}
                required
              />
            </div>
            <div>
              <Label>Parcelas</Label>
              <Input type="number" min="1" max="24" value={form.installments} onChange={(e) => set("installments", e.target.value)} />
            </div>
          </div>

          {installments > 1 && totalAmount > 0 && (
            <div className="text-xs text-muted-foreground bg-muted/50 rounded-md px-3 py-2">
              {installments}x de <strong className="text-foreground">{fmtBRL(perInstallment)}</strong> · Total {fmtBRL(totalAmount)}
            </div>
          )}

          <div>
            <Label>Paciente</Label>
            <Popover open={patientPickerOpen} onOpenChange={setPatientPickerOpen}>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" role="combobox" className="w-full justify-between font-normal">
                  {selectedPatient ? selectedPatient.full_name : <span className="text-muted-foreground">Buscar por nome ou CPF...</span>}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                <Command shouldFilter={false}>
                  <CommandInput placeholder="Nome ou CPF..." value={patientSearch} onValueChange={setPatientSearch} />
                  <CommandList>
                    <CommandEmpty>{isSearching ? "Buscando..." : "Nenhum paciente encontrado."}</CommandEmpty>
                    <CommandGroup>
                      <CommandItem value="__none__" onSelect={() => { set("patient_id", ""); setSelectedPatientInfo(null); setPatientPickerOpen(false); }}>
                        <Check className={cn("mr-2 h-4 w-4", !form.patient_id ? "opacity-100" : "opacity-0")} />
                        <span className="text-muted-foreground">Sem paciente</span>
                      </CommandItem>
                      {patients.map((p: any) => (
                        <CommandItem
                          key={p.id}
                          value={p.id}
                          onSelect={() => { set("patient_id", p.id); setSelectedPatientInfo(p); setPatientPickerOpen(false); }}
                        >
                          <Check className={cn("mr-2 h-4 w-4", form.patient_id === p.id ? "opacity-100" : "opacity-0")} />
                          <div className="flex flex-col">
                            <span>{p.full_name}</span>
                            {p.cpf && <span className="text-xs text-muted-foreground">{redactCPF(p.cpf)}</span>}
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {form.type === "receita" && (
            <div>
              <Label>Médico responsável</Label>
              <Select value={form.doctor_id || "__none__"} onValueChange={(v) => set("doctor_id", v === "__none__" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Nenhum</SelectItem>
                  {doctors.map((d) => (
                    <SelectItem key={d.user_id} value={d.user_id}>{d.full_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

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

          <div>
            <Label>Data</Label>
            <Input type="date" value={form.record_date} onChange={(e) => set("record_date", e.target.value)} />
          </div>

          <div>
            <Label>Descrição</Label>
            <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={2} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={loading || !totalAmount || totalAmount <= 0}>{loading ? "Salvando..." : "Salvar"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
