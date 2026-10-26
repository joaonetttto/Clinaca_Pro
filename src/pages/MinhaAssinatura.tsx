import { AppLayout } from "@/components/AppLayout";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CreditCard, Calendar, CheckCircle2, AlertTriangle, Clock, RefreshCw, Sparkles } from "lucide-react";
import { PaymentHistory } from "@/components/PaymentHistory";
import { toast } from "sonner";
import { useState } from "react";

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive"; className: string; icon: typeof CheckCircle2 }> = {
  trial: { label: "Período de Teste", variant: "secondary", className: "bg-blue-100 text-blue-700 hover:bg-blue-100", icon: Sparkles },
  ativa: { label: "Ativa", variant: "default", className: "bg-green-100 text-green-700 hover:bg-green-100", icon: CheckCircle2 },
  vencida: { label: "Vencida", variant: "destructive", className: "", icon: AlertTriangle },
  cancelada: { label: "Cancelada", variant: "secondary", className: "bg-muted text-muted-foreground", icon: AlertTriangle },
};

function fmtDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("pt-BR");
}
function fmtBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function MinhaAssinatura() {
  const { subscription, loading, daysRemaining, renew } = useSubscription();
  const [renewing, setRenewing] = useState(false);

  if (loading) {
    return (
      <AppLayout>
        <div className="p-8">Carregando assinatura...</div>
      </AppLayout>
    );
  }

  if (!subscription) {
    return (
      <AppLayout>
        <div className="p-8">Nenhuma assinatura encontrada.</div>
      </AppLayout>
    );
  }

  const status = statusConfig[subscription.status];
  const StatusIcon = status.icon;
  const handleRenew = async () => {
    setRenewing(true);
    try {
      await renew();
      toast.success("Assinatura renovada com sucesso! +30 dias.");
    } catch {
      toast.error("Erro ao renovar assinatura.");
    } finally {
      setRenewing(false);
    }
  };

  const showWarning = subscription.status === "vencida" || (subscription.status === "trial" && daysRemaining <= 3);

  return (
    <AppLayout>
      <div className="p-6 md:p-8 max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Minha Assinatura</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Gerencie o plano e o status da sua clínica no ClinicaPro.
          </p>
        </div>

        {showWarning && (
          <Card className={subscription.status === "vencida" ? "border-destructive bg-destructive/5" : "border-amber-300 bg-amber-50"}>
            <CardContent className="pt-6 flex items-start gap-3">
              <AlertTriangle className={`w-5 h-5 mt-0.5 ${subscription.status === "vencida" ? "text-destructive" : "text-amber-600"}`} />
              <div className="text-sm">
                {subscription.status === "vencida" ? (
                  <>
                    <p className="font-semibold text-destructive">Sua assinatura está vencida</p>
                    <p className="text-muted-foreground mt-1">
                      Você ainda pode acessar o sistema, mas ações como cadastrar pacientes, criar agendamentos, prontuários e usuários estão bloqueadas. Renove para continuar usando todos os recursos.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-amber-700">Seu período de teste está acabando</p>
                    <p className="text-muted-foreground mt-1">
                      Faltam {daysRemaining} {daysRemaining === 1 ? "dia" : "dias"} para o fim do trial. Renove para evitar interrupções.
                    </p>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <div className="flex items-start justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <CreditCard className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-xl">{subscription.plan}</CardTitle>
                  <CardDescription>Plano mensal de gestão de clínicas</CardDescription>
                </div>
              </div>
              <Badge className={status.className} variant={status.variant}>
                <StatusIcon className="w-3 h-3 mr-1" />
                {status.label}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <InfoBox icon={<CreditCard className="w-4 h-4" />} label="Valor mensal" value={fmtBRL(subscription.amount)} />
              <InfoBox icon={<Calendar className="w-4 h-4" />} label="Contratação" value={fmtDate(subscription.start_date)} />
              <InfoBox icon={<Calendar className="w-4 h-4" />} label="Vencimento" value={fmtDate(subscription.end_date)} />
              <InfoBox
                icon={<Clock className="w-4 h-4" />}
                label="Dias restantes"
                value={daysRemaining < 0 ? `${Math.abs(daysRemaining)} dias atrás` : `${daysRemaining} ${daysRemaining === 1 ? "dia" : "dias"}`}
                highlight={daysRemaining < 0 ? "destructive" : daysRemaining <= 3 ? "warning" : "default"}
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t">
              <Button onClick={handleRenew} disabled={renewing} className="gap-2">
                <RefreshCw className={`w-4 h-4 ${renewing ? "animate-spin" : ""}`} />
                {renewing ? "Renovando..." : "Renovar Assinatura"}
              </Button>
              <p className="text-xs text-muted-foreground self-center">
                Renovação simulada (+30 dias). Integração com Mercado Pago em breve.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">O que está incluso no plano</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            {[
              "Pacientes ilimitados",
              "Agenda completa com lembretes",
              "Prontuário eletrônico",
              "Gestão financeira",
              "Relatórios e dashboards",
              "Equipe ilimitada",
              "Identidade visual personalizada",
              "Suporte prioritário",
            ].map((f) => (
              <div key={f} className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0" />
                <span>{f}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <PaymentHistory />
      </div>
    </AppLayout>
  );
}

function InfoBox({ icon, label, value, highlight = "default" }: { icon: React.ReactNode; label: string; value: string; highlight?: "default" | "warning" | "destructive" }) {
  const cls =
    highlight === "destructive" ? "text-destructive" :
    highlight === "warning" ? "text-amber-600" : "text-foreground";
  return (
    <div className="p-4 rounded-lg border bg-card">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
        {icon}
        {label}
      </div>
      <div className={`text-lg font-semibold ${cls}`}>{value}</div>
    </div>
  );
}
