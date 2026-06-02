import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { CheckCircle2, Clock, AlertTriangle, XCircle, Receipt, CreditCard, Calendar, Search, Eye, Wallet, TrendingUp } from "lucide-react";

interface Payment {
  id: string;
  subscription_id: string;
  clinic_id: string;
  amount: number;
  status: string;
  payment_method: string | null;
  reference: string | null;
  billing_date: string;
  paid_at: string | null;
  gateway: string | null;
  gateway_transaction_id: string | null;
  notes: string | null;
}

const statusMap: Record<string, { label: string; className: string; icon: typeof CheckCircle2 }> = {
  paga: { label: "Pago", className: "bg-green-100 text-green-700 hover:bg-green-100", icon: CheckCircle2 },
  pendente: { label: "Pendente", className: "bg-amber-100 text-amber-700 hover:bg-amber-100", icon: Clock },
  vencida: { label: "Vencido", className: "bg-red-100 text-red-700 hover:bg-red-100", icon: AlertTriangle },
  cancelada: { label: "Cancelado", className: "bg-muted text-muted-foreground hover:bg-muted", icon: XCircle },
};

const fmtBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("pt-BR");
const fmtDateTime = (d: string) => new Date(d).toLocaleString("pt-BR");

export function PaymentHistory() {
  const { subscription } = useSubscription();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [periodFilter, setPeriodFilter] = useState<string>("all");
  const [selected, setSelected] = useState<Payment | null>(null);

  const fetchPayments = async () => {
    if (!subscription) return;
    setLoading(true);
    const { data } = await supabase
      .from("subscription_payments")
      .select("*")
      .eq("clinic_id", subscription.clinic_id)
      .order("billing_date", { ascending: false });
    setPayments((data || []) as Payment[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchPayments();
    if (!subscription) return;
    const channel = supabase
      .channel("subscription_payments_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "subscription_payments" }, fetchPayments)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscription?.id]);

  const filtered = useMemo(() => {
    const now = new Date();
    return payments.filter(p => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (periodFilter !== "all") {
        const d = new Date(p.billing_date + "T00:00:00");
        const diffDays = (now.getTime() - d.getTime()) / 86400000;
        if (periodFilter === "30" && diffDays > 30) return false;
        if (periodFilter === "90" && diffDays > 90) return false;
        if (periodFilter === "365" && diffDays > 365) return false;
      }
      if (search) {
        const q = search.toLowerCase();
        const hay = `${p.reference || ""} ${p.payment_method || ""} ${p.gateway || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payments, statusFilter, periodFilter, search]);

  const totalPaid = useMemo(
    () => payments.filter(p => p.status === "paga").reduce((sum, p) => sum + Number(p.amount), 0),
    [payments]
  );
  const lastPayment = useMemo(
    () => payments.find(p => p.status === "paga") || null,
    [payments]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          icon={<TrendingUp className="w-4 h-4" />}
          label="Total pago"
          value={fmtBRL(totalPaid)}
          accent="text-green-600"
        />
        <SummaryCard
          icon={<Receipt className="w-4 h-4" />}
          label="Cobranças"
          value={String(payments.length)}
        />
        <SummaryCard
          icon={<Wallet className="w-4 h-4" />}
          label="Último pagamento"
          value={lastPayment ? fmtDate(lastPayment.billing_date) : "—"}
        />
        <SummaryCard
          icon={<Calendar className="w-4 h-4" />}
          label="Próximo vencimento"
          value={subscription ? fmtDate(subscription.end_date) : "—"}
        />
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4">
          <CardTitle className="text-base flex items-center gap-2">
            <Receipt className="w-4 h-4" />
            Histórico de Pagamentos
          </CardTitle>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-2 top-2.5 text-muted-foreground" />
              <Input
                placeholder="Buscar referência..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-8 h-9 w-48"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-36"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos status</SelectItem>
                <SelectItem value="paga">Pago</SelectItem>
                <SelectItem value="pendente">Pendente</SelectItem>
                <SelectItem value="vencida">Vencido</SelectItem>
                <SelectItem value="cancelada">Cancelado</SelectItem>
              </SelectContent>
            </Select>
            <Select value={periodFilter} onValueChange={setPeriodFilter}>
              <SelectTrigger className="h-9 w-36"><SelectValue placeholder="Período" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todo período</SelectItem>
                <SelectItem value="30">Últimos 30 dias</SelectItem>
                <SelectItem value="90">Últimos 90 dias</SelectItem>
                <SelectItem value="365">Último ano</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 text-sm text-muted-foreground">Carregando...</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              <Receipt className="w-8 h-8 mx-auto mb-2 opacity-50" />
              Nenhuma cobrança encontrada.
              <p className="text-xs mt-1">Renove sua assinatura para gerar o primeiro pagamento.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Referência</TableHead>
                  <TableHead>Forma</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(p => {
                  const s = statusMap[p.status] || statusMap.pendente;
                  const Icon = s.icon;
                  return (
                    <TableRow key={p.id} className="cursor-pointer" onClick={() => setSelected(p)}>
                      <TableCell className="font-medium">{fmtDate(p.billing_date)}</TableCell>
                      <TableCell>{p.reference || "—"}</TableCell>
                      <TableCell className="text-muted-foreground">{p.payment_method || "—"}</TableCell>
                      <TableCell className="font-semibold">{fmtBRL(Number(p.amount))}</TableCell>
                      <TableCell>
                        <Badge className={s.className} variant="secondary">
                          <Icon className="w-3 h-3 mr-1" />
                          {s.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); setSelected(p); }}>
                          <Eye className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent>
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Receipt className="w-5 h-5" />
                  Detalhes da Cobrança
                </DialogTitle>
                <DialogDescription>{selected.reference || "Mensalidade"}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                  <div>
                    <p className="text-xs text-muted-foreground">Valor</p>
                    <p className="text-2xl font-bold">{fmtBRL(Number(selected.amount))}</p>
                  </div>
                  {(() => {
                    const s = statusMap[selected.status] || statusMap.pendente;
                    const Icon = s.icon;
                    return (
                      <Badge className={s.className} variant="secondary">
                        <Icon className="w-3 h-3 mr-1" />
                        {s.label}
                      </Badge>
                    );
                  })()}
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <DetailItem label="Data da cobrança" value={fmtDate(selected.billing_date)} />
                  <DetailItem label="Pago em" value={selected.paid_at ? fmtDateTime(selected.paid_at) : "—"} />
                  <DetailItem label="Forma de pagamento" value={selected.payment_method || "—"} icon={<CreditCard className="w-3 h-3" />} />
                  <DetailItem label="Gateway" value={selected.gateway || "—"} />
                  <DetailItem label="Referência" value={selected.reference || "—"} />
                  <DetailItem label="ID transação" value={selected.gateway_transaction_id || "—"} />
                </div>
                {selected.notes && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Observações</p>
                    <p className="text-sm">{selected.notes}</p>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SummaryCard({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: string; accent?: string }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">{icon}{label}</div>
        <div className={`text-xl font-semibold ${accent || ""}`}>{value}</div>
      </CardContent>
    </Card>
  );
}

function DetailItem({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground flex items-center gap-1">{icon}{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}
