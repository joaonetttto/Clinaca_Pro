import { motion } from "framer-motion";
import { DollarSign, TrendingUp, TrendingDown, CreditCard, ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

const Financeiro = () => {
  const { clinicId } = useAuth();

  const startOfMonth = (() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split("T")[0];
  })();

  const { data: monthRecords = [] } = useQuery({
    queryKey: ["financial-month", clinicId, startOfMonth],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from("financial_records")
        .select("*, patients(full_name)")
        .eq("clinic_id", clinicId)
        .gte("record_date", startOfMonth)
        .order("record_date", { ascending: false });
      return data ?? [];
    },
    enabled: !!clinicId,
  });

  const receita = monthRecords
    .filter((r: any) => r.type === "receita")
    .reduce((sum: number, r: any) => sum + Number(r.amount), 0);

  const despesa = monthRecords
    .filter((r: any) => r.type === "despesa")
    .reduce((sum: number, r: any) => sum + Number(r.amount), 0);

  const lucro = receita - despesa;

  const fmt = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

  const latestRecords = monthRecords.slice(0, 10);

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Financeiro</h1>
          <p className="text-muted-foreground text-sm">Controle de receitas e despesas</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-success/10">
                  <TrendingUp className="w-5 h-5 text-success" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Receita do Mês</p>
                  <p className="text-xl font-bold">{fmt(receita)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-destructive/10">
                  <TrendingDown className="w-5 h-5 text-destructive" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Despesas do Mês</p>
                  <p className="text-xl font-bold">{fmt(despesa)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-primary/10">
                  <DollarSign className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Lucro Líquido</p>
                  <p className="text-xl font-bold">{fmt(lucro)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-primary" />
              Últimas Transações do Mês
            </CardTitle>
          </CardHeader>
          <CardContent>
            {latestRecords.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhuma transação neste mês.</p>
            ) : (
              <div className="space-y-2">
                {latestRecords.map((t: any, i: number) => (
                  <motion.div
                    key={t.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.03 }}
                    className="flex items-center justify-between py-2.5 border-b border-border last:border-0"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center ${t.type === "receita" ? "bg-success/10" : "bg-destructive/10"}`}>
                        <ArrowUpRight className={`w-4 h-4 ${t.type === "receita" ? "text-success" : "text-destructive rotate-180"}`} />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{t.patients?.full_name || t.description || "—"}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(t.record_date).toLocaleDateString("pt-BR")}
                          {t.payment_method && ` · ${t.payment_method}`}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-semibold ${t.type === "receita" ? "text-success" : "text-destructive"}`}>
                        {t.type === "despesa" ? "- " : ""}{fmt(Number(t.amount))}
                      </p>
                      {t.payment_status && (
                        <Badge variant={t.payment_status === "pago" ? "default" : "secondary"} className="text-[10px]">
                          {t.payment_status}
                        </Badge>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default Financeiro;
