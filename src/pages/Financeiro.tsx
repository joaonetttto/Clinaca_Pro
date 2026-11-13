import { useState } from "react";
import { motion } from "framer-motion";
import { DollarSign, TrendingUp, TrendingDown, CreditCard, ArrowUpRight, Filter, AlertTriangle, Stethoscope } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useClinicDoctors } from "@/hooks/useClinicDoctors";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AppLayout } from "@/components/AppLayout";
import { EmptyState } from "@/components/EmptyState";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { NewFinancialRecordDialog } from "@/components/NewFinancialRecordDialog";
import { toast } from "@/hooks/use-toast";
import { ListPagination } from "@/components/ListPagination";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";

const paymentMethodLabels: Record<string, string> = {
  dinheiro: "Dinheiro",
  pix: "PIX",
  cartao_credito: "Cartão Crédito",
  cartao_debito: "Cartão Débito",
  boleto: "Boleto",
  transferencia: "Transferência",
};

const PAGE_SIZE = 20;

const Financeiro = () => {
  const { clinicId } = useAuth();
  const queryClient = useQueryClient();

  const [dateFrom, setDateFrom] = useState(() => { const d = new Date(); d.setMonth(d.getMonth() - 3); return d.toISOString().split("T")[0]; });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split("T")[0]);
  const [filterType, setFilterType] = useState("todos");
  const [filterStatus, setFilterStatus] = useState("todos");
  const [page, setPage] = useState(1);

  // Qualquer mudança de filtro volta para a primeira página
  const resetPage = () => setPage(1);

  const { data: doctors = [] } = useClinicDoctors(clinicId);
  const doctorName = (id?: string | null) => (id ? doctors.find((d) => d.user_id === id)?.full_name : undefined);
  const [editing, setEditing] = useState<any | null>(null);
  const [editDoctor, setEditDoctor] = useState("__none__");
  const [savingDoctor, setSavingDoctor] = useState(false);

  const saveDoctor = async () => {
    if (!editing) return;
    setSavingDoctor(true);
    const { error } = await supabase.from("financial_records")
      .update({ doctor_id: editDoctor === "__none__" ? null : editDoctor })
      .eq("id", editing.id).eq("clinic_id", clinicId!);
    setSavingDoctor(false);
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    queryClient.invalidateQueries({ queryKey: ["financial-records"] });
    toast({ title: "Médico responsável atualizado" });
    setEditing(null);
  };

  const applyFilters = (q: any) => {
    let out = q.eq("clinic_id", clinicId).gte("record_date", dateFrom).lte("record_date", dateTo);
    if (filterType !== "todos") out = out.eq("type", filterType);
    if (filterStatus !== "todos") out = out.eq("payment_status", filterStatus);
    return out;
  };

  // Página atual (paginação no servidor)
  const { data: pageData, isLoading } = useQuery({
    queryKey: ["financial-records", clinicId, dateFrom, dateTo, filterType, filterStatus, page],
    queryFn: async () => {
      if (!clinicId) return { rows: [] as any[], total: 0 };
      const from = (page - 1) * PAGE_SIZE;
      const { data, count } = await applyFilters(
        supabase.from("financial_records").select("*, patients(full_name)", { count: "exact" })
      )
        .order("record_date", { ascending: false })
        .range(from, from + PAGE_SIZE - 1);
      return { rows: (data ?? []) as any[], total: count ?? 0 };
    },
    enabled: !!clinicId,
    placeholderData: (prev: any) => prev,
  });

  const filtered = pageData?.rows ?? [];
  const total = pageData?.total ?? 0;

  // Totais do período (independentes da página exibida)
  const { data: summary = { receita: 0, despesa: 0, pendentes: 0 } } = useQuery({
    queryKey: ["financial-summary", clinicId, dateFrom, dateTo, filterType, filterStatus],
    queryFn: async () => {
      if (!clinicId) return { receita: 0, despesa: 0, pendentes: 0 };
      const { data } = await applyFilters(
        supabase.from("financial_records").select("amount, type, payment_status")
      );
      const rows = data ?? [];
      return {
        receita: rows.filter((r: any) => r.type === "receita").reduce((s: number, r: any) => s + Number(r.amount), 0),
        despesa: rows.filter((r: any) => r.type === "despesa").reduce((s: number, r: any) => s + Number(r.amount), 0),
        pendentes: rows.filter((r: any) => r.payment_status === "pendente").length,
      };
    },
    enabled: !!clinicId,
  });

  const receita = summary.receita;
  const despesa = summary.despesa;
  const lucro = receita - despesa;
  const pendingCount = summary.pendentes;

  const fmt = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;


  const togglePaymentStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === "pago" ? "pendente" : "pago";
    const { error } = await supabase.from("financial_records").update({ payment_status: newStatus }).eq("id", id).eq("clinic_id", clinicId!);
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    queryClient.invalidateQueries({ queryKey: ["financial-records"] });
    queryClient.invalidateQueries({ queryKey: ["financial-summary"] });
    queryClient.invalidateQueries({ queryKey: ["financial-month"] });
    toast({ title: `Status atualizado para "${newStatus}"` });
  };

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Financeiro</h1>
            <p className="text-muted-foreground text-sm">Controle de receitas e despesas</p>
          </div>
          <NewFinancialRecordDialog />
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-success/10"><TrendingUp className="w-5 h-5 text-success" /></div>
                <div>
                  <p className="text-sm text-muted-foreground">Receita</p>
                  <p className="text-xl font-bold">{fmt(receita)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-destructive/10"><TrendingDown className="w-5 h-5 text-destructive" /></div>
                <div>
                  <p className="text-sm text-muted-foreground">Despesas</p>
                  <p className="text-xl font-bold">{fmt(despesa)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-primary/10"><DollarSign className="w-5 h-5 text-primary" /></div>
                <div>
                  <p className="text-sm text-muted-foreground">Lucro Líquido</p>
                  <p className="text-xl font-bold">{fmt(lucro)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-warning/10"><AlertTriangle className="w-5 h-5 text-warning" /></div>
                <div>
                  <p className="text-sm text-muted-foreground">Pendentes</p>
                  <p className="text-xl font-bold">{pendingCount}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Filter className="w-4 h-4 text-muted-foreground" />
              <Input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); resetPage(); }} className="w-40" />
              <span className="text-sm text-muted-foreground">até</span>
              <Input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); resetPage(); }} className="w-40" />
              <Select value={filterType} onValueChange={(v) => { setFilterType(v); resetPage(); }}>
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="receita">Receita</SelectItem>
                  <SelectItem value="despesa">Despesa</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); resetPage(); }}>
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="pago">Pago</SelectItem>
                  <SelectItem value="pendente">Pendente</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Records Table */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-primary" />
              Transações ({total})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <LoadingSkeleton variant="list" rows={5} />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={CreditCard}
                title="Nenhuma transação encontrada"
                description="Ajuste os filtros acima ou registre uma nova receita/despesa para começar a acompanhar o financeiro."
                compact
              />
            ) : (
              <div className="space-y-2">
                {filtered.map((t: any, i: number) => (
                  <motion.div
                    key={t.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.02 }}
                    className={`flex flex-wrap items-center justify-between gap-2 py-2.5 px-2 rounded-lg border ${t.payment_status === "pendente" ? "border-warning/30 bg-warning/5" : "border-border"}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1 basis-[200px]">
                      <div className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${t.type === "receita" ? "bg-success/10" : "bg-destructive/10"}`}>
                        <ArrowUpRight className={`w-4 h-4 ${t.type === "receita" ? "text-success" : "text-destructive rotate-180"}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium break-words">{t.patients?.full_name || t.description || "—"}</p>
                        <p className="text-xs text-muted-foreground break-words">
                          {new Date(t.record_date).toLocaleDateString("pt-BR")}
                          {t.payment_method && ` · ${paymentMethodLabels[t.payment_method] || t.payment_method}`}
                          {t.description && t.patients?.full_name && ` · ${t.description}`}
                          {t.type === "receita" && doctorName(t.doctor_id) && ` · ${doctorName(t.doctor_id)}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 sm:gap-3 shrink-0 ml-auto">
                      <div className="text-right">
                        <p className={`whitespace-nowrap text-sm font-semibold ${t.type === "receita" ? "text-success" : "text-destructive"}`}>
                          {t.type === "despesa" ? "- " : ""}{fmt(Number(t.amount))}
                        </p>
                      </div>
                      {t.type === "receita" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          aria-label="Editar médico responsável"
                          title="Médico responsável"
                          onClick={() => { setEditing(t); setEditDoctor(t.doctor_id || "__none__"); }}
                        >
                          <Stethoscope className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      <Button
                        variant={t.payment_status === "pago" ? "default" : "secondary"}
                        size="sm"
                        className="text-[10px] h-6 px-2"
                        onClick={() => togglePaymentStatus(t.id, t.payment_status)}
                      >
                        {t.payment_status === "pago" ? "Pago" : "Pendente"}
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
            <ListPagination
              page={page}
              pageSize={PAGE_SIZE}
              total={total}
              onPageChange={setPage}
              itemLabel="transações"
            />
          </CardContent>
        </Card>
      </div>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Médico responsável</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label>Profissional</Label>
            <Select value={editDoctor} onValueChange={setEditDoctor}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Nenhum</SelectItem>
                {doctors.map((d) => <SelectItem key={d.user_id} value={d.user_id}>{d.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={saveDoctor} disabled={savingDoctor}>{savingDoctor ? "Salvando..." : "Salvar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
};

export default Financeiro;
