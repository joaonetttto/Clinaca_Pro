import { useEffect, useMemo, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Building2, Users, DollarSign, AlertTriangle, TrendingUp, Search,
  Lock, Unlock, CalendarPlus, XCircle, CheckCircle2, Eye, BellRing,
} from "lucide-react";
import { toast } from "sonner";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  LineChart, Line, Legend,
} from "recharts";

type Status = "trial" | "ativa" | "vencida" | "cancelada";

interface ClinicRow {
  id: string;
  name: string;
  email: string;
  created_at: string;
  blocked: boolean;
  subscription: {
    id: string;
    plan: string;
    status: Status;
    amount: number;
    start_date: string;
    end_date: string;
  } | null;
  responsible: string | null;
}

const STATUS_META: Record<Status, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; color: string }> = {
  trial: { label: "Trial", variant: "secondary", color: "bg-blue-500" },
  ativa: { label: "Ativa", variant: "default", color: "bg-emerald-500" },
  vencida: { label: "Vencida", variant: "destructive", color: "bg-red-500" },
  cancelada: { label: "Cancelada", variant: "outline", color: "bg-gray-400" },
};

const BRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("pt-BR") : "—";

const daysUntil = (d: string) => {
  const ms = new Date(d).getTime() - new Date().setHours(0, 0, 0, 0);
  return Math.ceil(ms / 86400000);
};

export default function AdminSaaS() {
  const [rows, setRows] = useState<ClinicRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [planFilter, setPlanFilter] = useState<string>("todos");
  const [periodFilter, setPeriodFilter] = useState<string>("todos");
  const [selected, setSelected] = useState<ClinicRow | null>(null);
  const [extendDays, setExtendDays] = useState<number>(30);

  const load = async () => {
    setLoading(true);
    const [clinicsRes, subsRes, profilesRes] = await Promise.all([
      supabase.from("clinics").select("id, name, email, created_at, blocked").order("created_at", { ascending: false }),
      supabase.from("subscriptions").select("*"),
      supabase.from("profiles").select("clinic_id, full_name").not("clinic_id", "is", null),
    ]);

    if (clinicsRes.error) {
      toast.error("Falha ao carregar clínicas: " + clinicsRes.error.message);
      setLoading(false);
      return;
    }

    const subsByClinic = new Map<string, any>();
    (subsRes.data || []).forEach((s: any) => subsByClinic.set(s.clinic_id, s));
    const respByClinic = new Map<string, string>();
    (profilesRes.data || []).forEach((p: any) => {
      if (p.clinic_id && !respByClinic.has(p.clinic_id)) respByClinic.set(p.clinic_id, p.full_name);
    });

    const merged: ClinicRow[] = (clinicsRes.data || []).map((c: any) => ({
      id: c.id,
      name: c.name,
      email: c.email,
      created_at: c.created_at,
      blocked: c.blocked ?? false,
      subscription: subsByClinic.get(c.id) ?? null,
      responsible: respByClinic.get(c.id) ?? null,
    }));
    setRows(merged);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  // KPIs
  const kpis = useMemo(() => {
    const total = rows.length;
    let ativas = 0, vencidas = 0, trial = 0, canceladas = 0;
    let mrr = 0, totalAcumulado = 0;
    rows.forEach((r) => {
      const s = r.subscription;
      if (!s) return;
      if (s.status === "ativa") { ativas++; mrr += Number(s.amount); }
      else if (s.status === "vencida") vencidas++;
      else if (s.status === "trial") trial++;
      else if (s.status === "cancelada") canceladas++;
      // total acumulado: meses decorridos * amount (estimativa)
      const months = Math.max(1, Math.ceil((Date.now() - new Date(s.start_date).getTime()) / (1000 * 60 * 60 * 24 * 30)));
      if (s.status !== "cancelada") totalAcumulado += Number(s.amount) * months;
    });
    return { total, ativas, vencidas, trial, canceladas, mrr, totalAcumulado };
  }, [rows]);

  // Charts: growth (clinics signed up per month - last 6 months)
  const growthData = useMemo(() => {
    const map = new Map<string, { mes: string; clinicas: number; mrr: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });
      map.set(key, { mes: label, clinicas: 0, mrr: 0 });
    }
    rows.forEach((r) => {
      const d = new Date(r.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const bucket = map.get(key);
      if (bucket) {
        bucket.clinicas++;
        if (r.subscription?.status === "ativa") bucket.mrr += Number(r.subscription.amount);
      }
    });
    return Array.from(map.values());
  }, [rows]);

  // Alerts
  const expiringSoon = rows.filter((r) => r.subscription && r.subscription.status !== "cancelada" && daysUntil(r.subscription.end_date) <= 7 && daysUntil(r.subscription.end_date) >= 0);
  const expired = rows.filter((r) => r.subscription?.status === "vencida");
  const newClinics = rows.filter((r) => daysUntil(r.created_at) >= -7);

  // Filters
  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (search) {
        const q = search.toLowerCase();
        if (!r.name.toLowerCase().includes(q) && !r.email.toLowerCase().includes(q)) return false;
      }
      if (statusFilter !== "todos" && r.subscription?.status !== statusFilter) return false;
      if (planFilter !== "todos" && r.subscription?.plan !== planFilter) return false;
      if (periodFilter !== "todos") {
        const days = -daysUntil(r.created_at);
        if (periodFilter === "30" && days > 30) return false;
        if (periodFilter === "90" && days > 90) return false;
        if (periodFilter === "365" && days > 365) return false;
      }
      return true;
    });
  }, [rows, search, statusFilter, planFilter, periodFilter]);

  const plans = Array.from(new Set(rows.map((r) => r.subscription?.plan).filter(Boolean))) as string[];

  // Actions
  const toggleBlock = async (row: ClinicRow) => {
    const { error } = await supabase.from("clinics").update({ blocked: !row.blocked }).eq("id", row.id);
    if (error) return toast.error("Erro: " + error.message);
    toast.success(row.blocked ? "Clínica desbloqueada" : "Clínica bloqueada");
    load();
  };

  const changeStatus = async (row: ClinicRow, status: Status) => {
    if (!row.subscription) return;
    const { error } = await supabase.from("subscriptions").update({ status }).eq("id", row.subscription.id);
    if (error) return toast.error("Erro: " + error.message);
    toast.success("Status atualizado");
    load();
    setSelected(null);
  };

  const extend = async (row: ClinicRow, days: number) => {
    if (!row.subscription) return;
    const base = new Date(row.subscription.end_date);
    if (base < new Date()) base.setTime(Date.now());
    base.setDate(base.getDate() + days);
    const newDate = base.toISOString().split("T")[0];
    const { error } = await supabase.from("subscriptions").update({ end_date: newDate, status: "ativa" }).eq("id", row.subscription.id);
    if (error) return toast.error("Erro: " + error.message);
    toast.success(`Vencimento prorrogado em ${days} dias`);
    load();
    setSelected(null);
  };

  const cancel = async (row: ClinicRow) => {
    if (!row.subscription) return;
    if (!confirm(`Cancelar assinatura de ${row.name}?`)) return;
    const { error } = await supabase.from("subscriptions").update({ status: "cancelada" }).eq("id", row.subscription.id);
    if (error) return toast.error("Erro: " + error.message);
    toast.success("Assinatura cancelada");
    load();
    setSelected(null);
  };

  return (
    <AppLayout>
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admin SaaS</h1>
          <p className="text-muted-foreground">Gestão da plataforma ClinicaPro e suas clínicas assinantes</p>
        </div>

        {/* Alerts */}
        {(expiringSoon.length > 0 || expired.length > 0 || newClinics.length > 0) && (
          <div className="grid gap-3 md:grid-cols-3">
            {expired.length > 0 && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>{expired.length} vencida(s)</AlertTitle>
                <AlertDescription>Assinaturas que precisam de atenção.</AlertDescription>
              </Alert>
            )}
            {expiringSoon.length > 0 && (
              <Alert>
                <BellRing className="h-4 w-4" />
                <AlertTitle>{expiringSoon.length} vence(m) em ≤ 7 dias</AlertTitle>
                <AlertDescription>Cobranças próximas do vencimento.</AlertDescription>
              </Alert>
            )}
            {newClinics.length > 0 && (
              <Alert>
                <CheckCircle2 className="h-4 w-4" />
                <AlertTitle>{newClinics.length} nova(s) clínica(s)</AlertTitle>
                <AlertDescription>Cadastros nos últimos 7 dias.</AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {/* KPIs */}
        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
          <KpiCard title="Clínicas" value={kpis.total} icon={Building2} />
          <KpiCard title="Ativas" value={kpis.ativas} icon={CheckCircle2} tone="emerald" />
          <KpiCard title="Trial" value={kpis.trial} icon={Users} tone="blue" />
          <KpiCard title="Vencidas" value={kpis.vencidas} icon={XCircle} tone="red" />
          <KpiCard title="MRR" value={BRL(kpis.mrr)} icon={TrendingUp} tone="emerald" />
          <KpiCard title="Acumulado" value={BRL(kpis.totalAcumulado)} icon={DollarSign} />
        </div>

        {/* Charts */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Novas clínicas / mês</CardTitle>
              <CardDescription>Últimos 6 meses</CardDescription>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={growthData}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="mes" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="clinicas" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Evolução do MRR</CardTitle>
              <CardDescription>Receita recorrente por mês de cadastro</CardDescription>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={growthData}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="mes" />
                  <YAxis tickFormatter={(v) => `R$${v}`} />
                  <Tooltip formatter={(v: number) => BRL(v)} />
                  <Legend />
                  <Line type="monotone" dataKey="mrr" name="MRR" stroke="hsl(var(--primary))" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Filters + Table */}
        <Card>
          <CardHeader>
            <CardTitle>Clínicas Assinantes</CardTitle>
            <CardDescription>Gerencie status, vencimentos e bloqueios</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2 mb-4">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input placeholder="Buscar por nome ou email..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px]"><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos status</SelectItem>
                  <SelectItem value="trial">Trial</SelectItem>
                  <SelectItem value="ativa">Ativa</SelectItem>
                  <SelectItem value="vencida">Vencida</SelectItem>
                  <SelectItem value="cancelada">Cancelada</SelectItem>
                </SelectContent>
              </Select>
              <Select value={planFilter} onValueChange={setPlanFilter}>
                <SelectTrigger className="w-[140px]"><SelectValue placeholder="Plano" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos planos</SelectItem>
                  {plans.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={periodFilter} onValueChange={setPeriodFilter}>
                <SelectTrigger className="w-[180px]"><SelectValue placeholder="Período" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Qualquer período</SelectItem>
                  <SelectItem value="30">Últimos 30 dias</SelectItem>
                  <SelectItem value="90">Últimos 90 dias</SelectItem>
                  <SelectItem value="365">Último ano</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Clínica</TableHead>
                    <TableHead>Responsável</TableHead>
                    <TableHead>Plano</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Vencimento</TableHead>
                    <TableHead>Cadastro</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Carregando...</TableCell></TableRow>
                  ) : filtered.length === 0 ? (
                    <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Nenhuma clínica encontrada</TableCell></TableRow>
                  ) : filtered.map((r) => {
                    const s = r.subscription;
                    const meta = s ? STATUS_META[s.status] : null;
                    return (
                      <TableRow key={r.id} className={r.blocked ? "opacity-60" : ""}>
                        <TableCell>
                          <div className="font-medium flex items-center gap-2">
                            {r.name}
                            {r.blocked && <Badge variant="destructive" className="text-[10px]">Bloqueada</Badge>}
                          </div>
                          <div className="text-xs text-muted-foreground">{r.email}</div>
                        </TableCell>
                        <TableCell>{r.responsible || "—"}</TableCell>
                        <TableCell>{s?.plan || "—"}</TableCell>
                        <TableCell>{meta ? <Badge variant={meta.variant}>{meta.label}</Badge> : <Badge variant="outline">Sem assinatura</Badge>}</TableCell>
                        <TableCell>{s ? fmtDate(s.end_date) : "—"}</TableCell>
                        <TableCell>{fmtDate(r.created_at)}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm" onClick={() => setSelected(r)}>
                            <Eye className="w-4 h-4 mr-1" /> Detalhes
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Details Dialog */}
        <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
          <DialogContent className="max-w-lg">
            {selected && (
              <>
                <DialogHeader>
                  <DialogTitle>{selected.name}</DialogTitle>
                  <DialogDescription>{selected.email}</DialogDescription>
                </DialogHeader>
                <div className="space-y-3 text-sm">
                  <Field label="Responsável" value={selected.responsible || "—"} />
                  <Field label="Cadastro" value={fmtDate(selected.created_at)} />
                  <Field label="Status do acesso" value={selected.blocked ? "Bloqueada" : "Ativa"} />
                  {selected.subscription ? (
                    <>
                      <Field label="Plano" value={selected.subscription.plan} />
                      <Field label="Valor mensal" value={BRL(Number(selected.subscription.amount))} />
                      <Field label="Status da assinatura" value={STATUS_META[selected.subscription.status].label} />
                      <Field label="Início" value={fmtDate(selected.subscription.start_date)} />
                      <Field label="Vencimento" value={`${fmtDate(selected.subscription.end_date)} (${daysUntil(selected.subscription.end_date)} dias)`} />
                    </>
                  ) : (
                    <p className="text-muted-foreground">Esta clínica ainda não possui assinatura.</p>
                  )}

                  {selected.subscription && (
                    <div className="pt-3 border-t space-y-3">
                      <div>
                        <p className="text-xs font-medium mb-1">Alterar status</p>
                        <Select onValueChange={(v) => changeStatus(selected, v as Status)} value={selected.subscription.status}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="trial">Trial</SelectItem>
                            <SelectItem value="ativa">Ativa</SelectItem>
                            <SelectItem value="vencida">Vencida</SelectItem>
                            <SelectItem value="cancelada">Cancelada</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <p className="text-xs font-medium mb-1">Prorrogar vencimento</p>
                        <div className="flex gap-2">
                          <Input type="number" min={1} value={extendDays} onChange={(e) => setExtendDays(Number(e.target.value))} />
                          <Button onClick={() => extend(selected, extendDays)}>
                            <CalendarPlus className="w-4 h-4 mr-1" /> +{extendDays}d
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <DialogFooter className="flex-wrap gap-2 sm:justify-between">
                  <Button variant={selected.blocked ? "default" : "outline"} onClick={() => toggleBlock(selected)}>
                    {selected.blocked ? <><Unlock className="w-4 h-4 mr-1" /> Desbloquear</> : <><Lock className="w-4 h-4 mr-1" /> Bloquear</>}
                  </Button>
                  {selected.subscription && selected.subscription.status !== "cancelada" && (
                    <Button variant="destructive" onClick={() => cancel(selected)}>
                      <XCircle className="w-4 h-4 mr-1" /> Cancelar assinatura
                    </Button>
                  )}
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}

function KpiCard({ title, value, icon: Icon, tone }: { title: string; value: string | number; icon: any; tone?: "emerald" | "red" | "blue" }) {
  const toneCls = tone === "emerald" ? "text-emerald-600" : tone === "red" ? "text-red-600" : tone === "blue" ? "text-blue-600" : "text-primary";
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-muted-foreground">{title}</span>
          <Icon className={`w-4 h-4 ${toneCls}`} />
        </div>
        <div className="text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  );
}
