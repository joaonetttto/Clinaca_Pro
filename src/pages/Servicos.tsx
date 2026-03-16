import { useState } from "react";
import { motion } from "framer-motion";
import { Plus, Pencil, ToggleLeft, ToggleRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";

interface ServiceForm {
  name: string;
  price: string;
  duration_minutes: string;
}

const Servicos = () => {
  const { clinicId } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ServiceForm>({ name: "", price: "", duration_minutes: "" });
  const [saving, setSaving] = useState(false);

  const { data: services = [], isLoading } = useQuery({
    queryKey: ["services", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from("services")
        .select("*")
        .eq("clinic_id", clinicId)
        .order("name");
      return data ?? [];
    },
    enabled: !!clinicId,
  });

  const openNew = () => {
    setEditingId(null);
    setForm({ name: "", price: "", duration_minutes: "" });
    setOpen(true);
  };

  const openEdit = (s: any) => {
    setEditingId(s.id);
    setForm({
      name: s.name,
      price: s.price?.toString() ?? "",
      duration_minutes: s.duration_minutes?.toString() ?? "",
    });
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId || !form.name.trim()) return;
    setSaving(true);

    const payload = {
      clinic_id: clinicId,
      name: form.name.trim(),
      price: form.price ? parseFloat(form.price) : null,
      duration_minutes: form.duration_minutes ? parseInt(form.duration_minutes) : null,
    };

    if (editingId) {
      const { error } = await supabase.from("services").update(payload).eq("id", editingId);
      if (error) {
        toast({ title: "Erro ao atualizar", description: error.message, variant: "destructive" });
      } else {
        toast({ title: "Serviço atualizado!" });
      }
    } else {
      const { error } = await supabase.from("services").insert(payload);
      if (error) {
        toast({ title: "Erro ao criar", description: error.message, variant: "destructive" });
      } else {
        toast({ title: "Serviço criado!" });
      }
    }

    setSaving(false);
    setOpen(false);
    queryClient.invalidateQueries({ queryKey: ["services"] });
  };

  const toggleActive = async (id: string, currentlyActive: boolean) => {
    await supabase.from("services").update({ is_active: !currentlyActive }).eq("id", id);
    queryClient.invalidateQueries({ queryKey: ["services"] });
    toast({ title: currentlyActive ? "Serviço desativado" : "Serviço ativado" });
  };

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Serviços</h1>
            <p className="text-muted-foreground text-sm">Gerencie os serviços oferecidos pela clínica</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2" onClick={openNew}>
                <Plus className="w-4 h-4" />
                Novo Serviço
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>{editingId ? "Editar Serviço" : "Novo Serviço"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <Label>Nome do serviço *</Label>
                  <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Preço (R$)</Label>
                    <Input type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} placeholder="0,00" />
                  </div>
                  <div>
                    <Label>Duração (min)</Label>
                    <Input type="number" min="1" value={form.duration_minutes} onChange={(e) => setForm((f) => ({ ...f, duration_minutes: e.target.value }))} placeholder="30" />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                  <Button type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">Lista de Serviços</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-sm text-muted-foreground text-center py-8">Carregando...</p>
            ) : services.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhum serviço cadastrado.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 px-2 font-medium text-muted-foreground">Nome</th>
                      <th className="text-left py-3 px-2 font-medium text-muted-foreground">Preço</th>
                      <th className="text-left py-3 px-2 font-medium text-muted-foreground">Duração</th>
                      <th className="text-left py-3 px-2 font-medium text-muted-foreground">Status</th>
                      <th className="text-right py-3 px-2 font-medium text-muted-foreground">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {services.map((s: any, i: number) => (
                      <motion.tr
                        key={s.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.03 }}
                        className="border-b border-border last:border-0 hover:bg-muted/50"
                      >
                        <td className="py-3 px-2 font-medium">{s.name}</td>
                        <td className="py-3 px-2">
                          {s.price != null ? `R$ ${Number(s.price).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : <span className="text-muted-foreground">—</span>}
                        </td>
                        <td className="py-3 px-2">
                          {s.duration_minutes ? `${s.duration_minutes} min` : <span className="text-muted-foreground">—</span>}
                        </td>
                        <td className="py-3 px-2">
                          <Badge variant={s.is_active ? "default" : "secondary"} className="text-[10px]">
                            {s.is_active ? "Ativo" : "Inativo"}
                          </Badge>
                        </td>
                        <td className="py-3 px-2 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(s)}>
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => toggleActive(s.id, s.is_active)}>
                              {s.is_active ? <ToggleRight className="w-4 h-4 text-primary" /> : <ToggleLeft className="w-4 h-4 text-muted-foreground" />}
                            </Button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default Servicos;
