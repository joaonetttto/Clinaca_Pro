import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Plus, Pencil, ToggleLeft, ToggleRight, Search, CheckCircle2, XCircle, Clock, DollarSign } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { EmptyState } from "@/components/EmptyState";
import { Briefcase } from "lucide-react";

interface ServiceForm {
  name: string;
  price: string; // stored as masked BRL string e.g. "R$ 120,00"
  durationValue: string;
  durationUnit: "min" | "h";
}

// ---------- Currency mask helpers ----------
function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  });
}

function maskCurrencyInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return formatBRL(parseInt(digits, 10));
}

function parseBRLToNumber(masked: string): number | null {
  if (!masked) return null;
  const digits = masked.replace(/\D/g, "");
  if (!digits) return null;
  return parseInt(digits, 10) / 100;
}

function numberToBRL(value: number | null | undefined): string {
  if (value == null) return "";
  return formatBRL(Math.round(Number(value) * 100));
}

// ---------- Duration helpers ----------
function splitDuration(totalMinutes: number | null | undefined): { value: string; unit: "min" | "h" } {
  if (!totalMinutes) return { value: "", unit: "min" };
  if (totalMinutes >= 60 && totalMinutes % 60 === 0) {
    return { value: String(totalMinutes / 60), unit: "h" };
  }
  return { value: String(totalMinutes), unit: "min" };
}

const DURATION_PRESETS_MIN = [15, 30, 45, 60, 90, 120];

const Servicos = () => {
  const { clinicId } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ServiceForm>({ name: "", price: "", durationValue: "30", durationUnit: "min" });
  const [saving, setSaving] = useState(false);
  const [pendingDeactivate, setPendingDeactivate] = useState<{ id: string; name: string } | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  const { data: services = [], isLoading } = useQuery({
    queryKey: ["services", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from("services")
        .select("*")
        .eq("clinic_id", clinicId)
        .order("is_active", { ascending: false })
        .order("name");
      return data ?? [];
    },
    enabled: !!clinicId,
  });

  const filteredServices = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (services as any[]).filter((s) => {
      const matchesTerm = !term || s.name.toLowerCase().includes(term);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && s.is_active) ||
        (statusFilter === "inactive" && !s.is_active);
      return matchesTerm && matchesStatus;
    });
  }, [services, search, statusFilter]);

  const activeCount = (services as any[]).filter((s) => s.is_active).length;
  const inactiveCount = (services as any[]).length - activeCount;

  const openNew = () => {
    setEditingId(null);
    setForm({ name: "", price: "", durationValue: "30", durationUnit: "min" });
    setOpen(true);
  };

  const openEdit = (s: any) => {
    setEditingId(s.id);
    const d = splitDuration(s.duration_minutes);
    setForm({
      name: s.name,
      price: numberToBRL(s.price),
      durationValue: d.value || "30",
      durationUnit: d.unit,
    });
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId || !form.name.trim()) return;
    setSaving(true);

    const priceNumber = parseBRLToNumber(form.price);
    const durationNum = form.durationValue ? parseInt(form.durationValue, 10) : null;
    const durationMinutes = durationNum
      ? form.durationUnit === "h"
        ? durationNum * 60
        : durationNum
      : null;

    const payload = {
      clinic_id: clinicId,
      name: form.name.trim(),
      price: priceNumber,
      duration_minutes: durationMinutes,
    };

    if (editingId) {
      const { error } = await supabase.from("services").update(payload).eq("id", editingId).eq("clinic_id", clinicId);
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
    queryClient.invalidateQueries({ queryKey: ["active-services"] });
  };

  const toggleActive = async (id: string, currentlyActive: boolean) => {
    await supabase.from("services").update({ is_active: !currentlyActive }).eq("id", id).eq("clinic_id", clinicId!);
    queryClient.invalidateQueries({ queryKey: ["services"] });
    queryClient.invalidateQueries({ queryKey: ["active-services"] });
    toast({ title: currentlyActive ? "Serviço desativado" : "Serviço ativado" });
  };

  const confirmDeactivate = async () => {
    if (!pendingDeactivate) return;
    await toggleActive(pendingDeactivate.id, true);
    setPendingDeactivate(null);
  };


  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Serviços</h1>
            <p className="text-muted-foreground text-sm">
              Gerencie os serviços oferecidos pela clínica — usados automaticamente na agenda.
            </p>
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
                  <Input
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Ex.: Consulta clínica"
                    required
                  />
                </div>

                <div>
                  <Label className="flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5" /> Preço
                  </Label>
                  <Input
                    inputMode="numeric"
                    value={form.price}
                    onChange={(e) => setForm((f) => ({ ...f, price: maskCurrencyInput(e.target.value) }))}
                    placeholder="R$ 0,00"
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Será preenchido automaticamente em novos agendamentos.
                  </p>
                </div>

                <div>
                  <Label className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Duração
                  </Label>
                  <div className="grid grid-cols-[1fr_110px] gap-2">
                    <Input
                      type="number"
                      min="1"
                      value={form.durationValue}
                      onChange={(e) => setForm((f) => ({ ...f, durationValue: e.target.value }))}
                      placeholder="30"
                    />
                    <Select
                      value={form.durationUnit}
                      onValueChange={(v) => setForm((f) => ({ ...f, durationUnit: v as "min" | "h" }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="min">Minutos</SelectItem>
                        <SelectItem value="h">Horas</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {form.durationUnit === "min" && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {DURATION_PRESETS_MIN.map((m) => (
                        <Button
                          key={m}
                          type="button"
                          variant={form.durationValue === String(m) ? "default" : "outline"}
                          size="sm"
                          className="h-7 text-xs px-2"
                          onClick={() => setForm((f) => ({ ...f, durationValue: String(m), durationUnit: "min" }))}
                        >
                          {m >= 60 && m % 60 === 0 ? `${m / 60}h` : `${m}min`}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                  <Button type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar serviço por nome..."
                  className="pl-9"
                />
              </div>
              <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
                <SelectTrigger className="sm:w-[200px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos ({services.length})</SelectItem>
                  <SelectItem value="active">Ativos ({activeCount})</SelectItem>
                  <SelectItem value="inactive">Inativos ({inactiveCount})</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">
              Lista de Serviços
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                ({filteredServices.length} {filteredServices.length === 1 ? "resultado" : "resultados"})
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <LoadingSkeleton variant="table" rows={5} columns={5} />
            ) : filteredServices.length === 0 ? (
              <EmptyState
                icon={search || statusFilter !== "all" ? Search : Briefcase}
                title={search || statusFilter !== "all" ? "Nenhum serviço encontrado" : "Nenhum serviço cadastrado"}
                description={
                  search || statusFilter !== "all"
                    ? "Ajuste a busca ou o filtro de status para localizar o serviço desejado."
                    : "Cadastre os serviços da clínica para agilizar agendamentos e cobranças."
                }
                actionLabel={search || statusFilter !== "all" ? "Limpar filtros" : undefined}
                onAction={search || statusFilter !== "all" ? () => { setSearch(""); setStatusFilter("all"); } : undefined}
                compact
              />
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
                    {filteredServices.map((s: any, i: number) => {
                      const dur = splitDuration(s.duration_minutes);
                      return (
                        <motion.tr
                          key={s.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: i * 0.02 }}
                          className={`border-b border-border last:border-0 hover:bg-muted/50 ${!s.is_active ? "opacity-60" : ""}`}
                        >
                          <td className="py-3 px-2 font-medium">{s.name}</td>
                          <td className="py-3 px-2">
                            {s.price != null ? (
                              numberToBRL(s.price)
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="py-3 px-2">
                            {s.duration_minutes ? (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3 text-muted-foreground" />
                                {dur.value} {dur.unit === "h" ? (dur.value === "1" ? "hora" : "horas") : "min"}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="py-3 px-2">
                            {s.is_active ? (
                              <Badge className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 border-0">
                                <CheckCircle2 className="w-3 h-3" />
                                Ativo
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="gap-1">
                                <XCircle className="w-3 h-3" />
                                Inativo
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 px-2 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => openEdit(s)}
                                title="Editar"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() =>
                                  s.is_active
                                    ? setPendingDeactivate({ id: s.id, name: s.name })
                                    : toggleActive(s.id, false)
                                }
                                title={s.is_active ? "Desativar" : "Ativar"}
                              >
                                {s.is_active ? (
                                  <ToggleRight className="w-4 h-4 text-primary" />
                                ) : (
                                  <ToggleLeft className="w-4 h-4 text-muted-foreground" />
                                )}
                              </Button>
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <AlertDialog
          open={!!pendingDeactivate}
          onOpenChange={(o) => !o && setPendingDeactivate(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Desativar serviço?</AlertDialogTitle>
              <AlertDialogDescription>
                O serviço{pendingDeactivate ? ` "${pendingDeactivate.name}"` : ""} deixará de aparecer
                nas opções de novos agendamentos. Os agendamentos e registros financeiros já
                existentes não serão alterados, e você pode reativá-lo a qualquer momento.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={confirmDeactivate}>Desativar</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AppLayout>
  );
};

export default Servicos;
