import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, User, Phone as PhoneIcon, ShieldPlus, FileText } from "lucide-react";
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
  const [errors, setErrors] = useState<Record<string, string>>({});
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

  const set = (field: string, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: "" }));
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.full_name.trim()) e.full_name = "Informe o nome completo do paciente.";
    if (form.cpf && !isValidCPF(form.cpf)) e.cpf = "CPF deve ter 11 dígitos.";
    if (form.phone && !isValidPhone(form.phone)) e.phone = "Telefone deve ter 10 ou 11 dígitos.";
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) e.email = "E-mail inválido.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guard("cadastrar pacientes")) return;
    if (!clinicId || !user) return;
    if (!validate()) return;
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
    setErrors({});
    setOpen(false);
  };

  const inputClass = (field: string) =>
    `transition-shadow focus-visible:ring-2 focus-visible:ring-primary/40 ${errors[field] ? "border-destructive focus-visible:ring-destructive/30" : ""}`;

  const SectionTitle = ({ icon: Icon, children }: { icon: any; children: React.ReactNode }) => (
    <div className="flex items-center gap-2 pb-2 mb-1 border-b">
      <Icon className="w-3.5 h-3.5 text-primary" />
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{children}</h3>
    </div>
  );

  const FieldError = ({ name }: { name: string }) =>
    errors[name] ? <p className="text-xs text-destructive mt-1">{errors[name]}</p> : null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2" disabled={!canCreate} title={!canCreate ? "Assinatura vencida — renove para cadastrar" : ""}>
          <Plus className="w-4 h-4" />
          Novo Paciente
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">Cadastrar Paciente</DialogTitle>
          <DialogDescription>Preencha as informações abaixo. Campos com * são obrigatórios.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 pt-2">
          {/* Identificação */}
          <section className="space-y-3">
            <SectionTitle icon={User}>Identificação</SectionTitle>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="full_name">Nome Completo *</Label>
                <Input id="full_name" value={form.full_name} onChange={(e) => set("full_name", e.target.value)} className={inputClass("full_name")} />
                <FieldError name="full_name" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cpf">CPF</Label>
                <Input id="cpf" value={form.cpf} onChange={(e) => set("cpf", maskCPF(e.target.value))} placeholder="000.000.000-00" inputMode="numeric" maxLength={14} className={inputClass("cpf")} />
                <FieldError name="cpf" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="birth_date">Data de Nascimento</Label>
                <Input id="birth_date" type="date" value={form.birth_date} onChange={(e) => set("birth_date", e.target.value)} className={inputClass("birth_date")} />
              </div>
            </div>
          </section>

          {/* Contato */}
          <section className="space-y-3">
            <SectionTitle icon={PhoneIcon}>Contato</SectionTitle>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="phone">Telefone</Label>
                <Input id="phone" value={form.phone} onChange={(e) => set("phone", maskPhone(e.target.value))} placeholder="(00) 00000-0000" inputMode="tel" maxLength={15} className={inputClass("phone")} />
                <FieldError name="phone" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="email@exemplo.com" className={inputClass("email")} />
                <FieldError name="email" />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="address">Endereço</Label>
                <Input id="address" value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="Rua, número, bairro, cidade" className={inputClass("address")} />
              </div>
            </div>
          </section>

          {/* Convênio */}
          <section className="space-y-3">
            <SectionTitle icon={ShieldPlus}>Convênio</SectionTitle>
            <div className="space-y-1.5">
              <Label htmlFor="insurance">Plano / Convênio</Label>
              <Input id="insurance" value={form.insurance} onChange={(e) => set("insurance", e.target.value)} placeholder="Ex.: Unimed, Particular..." className={inputClass("insurance")} />
            </div>
          </section>

          {/* Informações Clínicas */}
          <section className="space-y-3">
            <SectionTitle icon={FileText}>Informações Clínicas</SectionTitle>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="allergies">Alergias</Label>
                <Textarea id="allergies" value={form.allergies} onChange={(e) => set("allergies", e.target.value)} rows={2} placeholder="Liste alergias conhecidas..." className={inputClass("allergies")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="notes">Observações</Label>
                <Textarea id="notes" value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} placeholder="Observações gerais sobre o paciente..." className={inputClass("notes")} />
              </div>
            </div>
          </section>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={loading}>{loading ? "Salvando..." : "Cadastrar Paciente"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
