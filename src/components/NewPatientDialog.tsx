import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { maskCPF, maskPhone, isValidCPF, isValidPhone, onlyDigits } from "@/lib/masks";
import { useSubscriptionGuard } from "@/hooks/useSubscriptionGuard";
import { notify } from "@/lib/notifications";

export function NewPatientDialog() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const { clinicId, user } = useAuth();
  const queryClient = useQueryClient();
  const { guard, canCreate } = useSubscriptionGuard();

  const [form, setForm] = useState({
    full_name: "",
    cpf: "",
    birth_date: "",
    phone: "",
    email: "",
    address: "",
    insurance: "",
    allergies: "",
    notes: "",
  });

  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guard("cadastrar pacientes")) return;
    if (!clinicId || !user) return;
    if (!form.full_name.trim()) {
      toast({ title: "Nome é obrigatório", variant: "destructive" });
      return;
    }
    if (form.cpf && !isValidCPF(form.cpf)) {
      toast({ title: "CPF inválido", description: "O CPF deve ter 11 dígitos.", variant: "destructive" });
      return;
    }
    if (form.phone && !isValidPhone(form.phone)) {
      toast({ title: "Telefone inválido", description: "O telefone deve ter 10 ou 11 dígitos.", variant: "destructive" });
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("patients").insert({
      clinic_id: clinicId,
      full_name: form.full_name.trim(),
      cpf: form.cpf ? onlyDigits(form.cpf) : null,
      birth_date: form.birth_date || null,
      phone: form.phone ? onlyDigits(form.phone) : null,
      email: form.email || null,
      address: form.address || null,
      insurance: form.insurance || null,
      allergies: form.allergies || null,
      notes: form.notes || null,
      created_by_user_id: user.id,
    });
    setLoading(false);
    if (error) {
      toast({ title: "Erro ao cadastrar paciente", description: error.message, variant: "destructive" });
      return;
    }
    // Notificação automática
    notify({
      clinicId,
      type: "info",
      title: "Novo paciente cadastrado",
      message: form.full_name.trim(),
      link: "/pacientes",
      prefKey: "notify_new_patient",
    });
    toast({ title: "Paciente cadastrado com sucesso!" });
    queryClient.invalidateQueries({ queryKey: ["patients"] });
    setForm({ full_name: "", cpf: "", birth_date: "", phone: "", email: "", address: "", insurance: "", allergies: "", notes: "" });
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2" disabled={!canCreate} title={!canCreate ? "Assinatura vencida — renove para cadastrar" : ""}>
          <Plus className="w-4 h-4" />
          Novo Paciente
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cadastrar Paciente</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="full_name">Nome Completo *</Label>
              <Input id="full_name" value={form.full_name} onChange={(e) => set("full_name", e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="cpf">CPF</Label>
              <Input id="cpf" value={form.cpf} onChange={(e) => set("cpf", maskCPF(e.target.value))} placeholder="000.000.000-00" inputMode="numeric" maxLength={14} />
            </div>
            <div>
              <Label htmlFor="birth_date">Data de Nascimento</Label>
              <Input id="birth_date" type="date" value={form.birth_date} onChange={(e) => set("birth_date", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="phone">Telefone</Label>
              <Input id="phone" value={form.phone} onChange={(e) => set("phone", maskPhone(e.target.value))} placeholder="(00) 00000-0000" inputMode="tel" maxLength={15} />
            </div>
            <div>
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="address">Endereço</Label>
              <Input id="address" value={form.address} onChange={(e) => set("address", e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="insurance">Convênio</Label>
              <Input id="insurance" value={form.insurance} onChange={(e) => set("insurance", e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="allergies">Alergias</Label>
              <Textarea id="allergies" value={form.allergies} onChange={(e) => set("allergies", e.target.value)} rows={2} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="notes">Observações</Label>
              <Textarea id="notes" value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={loading}>{loading ? "Salvando..." : "Cadastrar"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
