import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Users, CalendarCheck, CalendarClock, DollarSign, TrendingUp, AlertCircle, TrendingDown, Plus, UserPlus, FileText, CalendarPlus, PieChart as PieIcon, BarChart3,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AppLayout } from "@/components/AppLayout";
import { EmptyState } from "@/components/EmptyState";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import { CurrencyTooltip, PercentTooltip, gridProps, axisProps, fmtCompactBRL } from "@/components/charts/chart-theme";

const container = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } };
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.35 } } };

const COLORS = ["hsl(var(--primary))", "hsl(var(--accent))", "hsl(var(--warning))", "hsl(var(--info))", "hsl(var(--destructive))"];

const SectionTitle = ({ children, hint }: { children: React.ReactNode; hint?: string }) => (
  <div className="flex items-baseline justify-between mb-3">
    <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{children}</h2>
    {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
  </div>
);

const Dashboard = () => {
  const navigate = useNavigate();
  const { clinicId, role } = useAuth();
  const today = new Date().toISOString().split("T")[0];

  const { data: patientCount = 0 } = useQuery({
    queryKey: ["patient-count", clinicId],
    queryFn: async () => {
      if (!clinicId) return 0;
      const { count } = await supabase.from("patients").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId);
      return count ?? 0;
    },
    enabled: !!clinicId,
  });

  const { data: todayAppointments = 0 } = useQuery({
    queryKey: ["today-appointments", clinicId, today],
    queryFn: async () => {
      if (!clinicId) return 0;
      const { count } = await supabase.from("appointments").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId).eq("appointment_date", today);
      return count ?? 0;
    },
    enabled: !!clinicId,
  });

  const { data: weekAppointments = 0 } = useQuery({
    queryKey: ["week-appointments", clinicId],
    queryFn: async () => {
      if (!clinicId) return 0;
      const endOfWeek = new Date();
      endOfWeek.setDate(endOfWeek.getDate() + 7);
      const { count } = await supabase.from("appointments").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId).gte("appointment_date", today).lte("appointment_date", endOfWeek.toISOString().split("T")[0]);
      return count ?? 0;
    },
    enabled: !!clinicId,
  });

  const { data: monthRevenue = 0 } = useQuery({
    queryKey: ["month-revenue", clinicId],
    queryFn: async () => {
      if (!clinicId) return 0;
      const startOfMonth = new Date(); startOfMonth.setDate(1);
      const { data } = await supabase.from("financial_records").select("amount").eq("clinic_id", clinicId).eq("type", "receita").gte("record_date", startOfMonth.toISOString().split("T")[0]);
      return data?.reduce((sum, r) => sum + Number(r.amount), 0) ?? 0;
    },
    enabled: !!clinicId,
  });

  const { data: monthlyEvolution = [] } = useQuery({
    queryKey: ["monthly-evolution", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const months: { mes: string; receita: number; despesa: number }[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(); d.setMonth(d.getMonth() - i); d.setDate(1);
        const start = d.toISOString().split("T")[0];
        const end = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split("T")[0];
        const { data } = await supabase.from("financial_records").select("amount, type").eq("clinic_id", clinicId).gte("record_date", start).lte("record_date", end);
        const receita = (data ?? []).filter(r => r.type === "receita").reduce((s, r) => s + Number(r.amount), 0);
        const despesa = (data ?? []).filter(r => r.type === "despesa").reduce((s, r) => s + Number(r.amount), 0);
        months.push({ mes: d.toLocaleDateString("pt-BR", { month: "short" }), receita, despesa });
      }
      return months;
    },
    enabled: !!clinicId && role === "admin",
  });

  const { data: cancellationData = [] } = useQuery({
    queryKey: ["cancellation-rate", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const result: { mes: string; taxa: number }[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(); d.setMonth(d.getMonth() - i); d.setDate(1);
        const start = d.toISOString().split("T")[0];
        const end = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split("T")[0];
        const { count: total } = await supabase.from("appointments").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId).gte("appointment_date", start).lte("appointment_date", end);
        const { count: cancelled } = await supabase.from("appointments").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId).eq("status", "cancelado").gte("appointment_date", start).lte("appointment_date", end);
        const rate = total && total > 0 ? Math.round(((cancelled ?? 0) / total) * 100) : 0;
        result.push({ mes: d.toLocaleDateString("pt-BR", { month: "short" }), taxa: rate });
      }
      return result;
    },
    enabled: !!clinicId,
  });

  const { data: revenueByDoctor = [] } = useQuery({
    queryKey: ["revenue-by-doctor", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data: appointments } = await supabase.from("appointments").select("doctor_id, services(price)").eq("clinic_id", clinicId).eq("status", "concluido");
      if (!appointments || appointments.length === 0) return [];
      const doctorRevenue: Record<string, number> = {};
      const doctorCount: Record<string, number> = {};
      appointments.forEach((a: any) => {
        if (a.doctor_id && a.services?.price) {
          doctorRevenue[a.doctor_id] = (doctorRevenue[a.doctor_id] || 0) + Number(a.services.price);
          doctorCount[a.doctor_id] = (doctorCount[a.doctor_id] || 0) + 1;
        }
      });
      const ids = Object.keys(doctorRevenue);
      if (ids.length === 0) return [];
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", ids);
      const nameMap = Object.fromEntries((profiles ?? []).map(p => [p.user_id, p.full_name]));
      return ids.map((id, i) => ({ name: nameMap[id] || "—", value: doctorRevenue[id], count: doctorCount[id] || 0, color: COLORS[i % COLORS.length] }));
    },
    enabled: !!clinicId && role === "admin",
  });

  const { data: upcomingAppointments = [] } = useQuery({
    queryKey: ["upcoming-appointments", clinicId, today],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase.from("appointments").select("*, patients(full_name)").eq("clinic_id", clinicId).eq("appointment_date", today).order("appointment_time", { ascending: true }).limit(5);
      return data ?? [];
    },
    enabled: !!clinicId,
  });

  const { data: pendingCount = 0 } = useQuery({
    queryKey: ["pending-payments", clinicId],
    queryFn: async () => {
      if (!clinicId) return 0;
      const { count } = await supabase.from("financial_records").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId).eq("payment_status", "pendente");
      return count ?? 0;
    },
    enabled: !!clinicId && role === "admin",
  });

  const stats = [
    { title: "Total de Pacientes", value: patientCount.toString(), icon: Users, color: "text-primary", bg: "bg-primary/10", path: "/pacientes" },
    { title: "Consultas Hoje", value: todayAppointments.toString(), icon: CalendarCheck, color: "text-accent", bg: "bg-accent/10", path: "/agenda" },
    { title: "Próximos Agendamentos", value: weekAppointments.toString(), icon: CalendarClock, color: "text-info", bg: "bg-info/10", path: "/agenda" },
    { title: "Receita do Mês", value: `R$ ${monthRevenue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`, icon: DollarSign, color: "text-success", bg: "bg-success/10", path: "/financeiro" },
  ];

  const legendStyle = { fontSize: 12, paddingTop: 8 } as const;

  return (
    <AppLayout>

      <div className="p-6 lg:p-8 space-y-8 max-w-[1400px] mx-auto">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground text-sm">Visão geral da sua clínica</p>
        </div>

        {/* SEÇÃO 1: AÇÕES RÁPIDAS — destaque operacional no topo */}
        <section>
          <SectionTitle>Ações Rápidas</SectionTitle>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Button
              size="lg"
              className="h-auto py-4 justify-start gap-3 bg-primary hover:bg-primary/90 shadow-sm"
              onClick={() => navigate("/agenda")}
            >
              <div className="p-2 rounded-lg bg-primary-foreground/15">
                <Plus className="w-5 h-5" />
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold">Novo Agendamento</p>
                <p className="text-xs opacity-80 font-normal">Marcar consulta</p>
              </div>
            </Button>

            <Button
              size="lg"
              variant="secondary"
              className="h-auto py-4 justify-start gap-3 shadow-sm"
              onClick={() => navigate("/pacientes")}
            >
              <div className="p-2 rounded-lg bg-accent/15 text-accent">
                <UserPlus className="w-5 h-5" />
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold">Cadastrar Paciente</p>
                <p className="text-xs text-muted-foreground font-normal">Novo registro</p>
              </div>
            </Button>

            <Button
              size="lg"
              variant="outline"
              className="h-auto py-4 justify-start gap-3"
              onClick={() => navigate("/financeiro")}
            >
              <div className="p-2 rounded-lg bg-success/10 text-success">
                <DollarSign className="w-5 h-5" />
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold">Financeiro</p>
                <p className="text-xs text-muted-foreground font-normal">Lançamentos</p>
              </div>
            </Button>

            <Button
              size="lg"
              variant="outline"
              className="h-auto py-4 justify-start gap-3"
              onClick={() => navigate("/relatorios")}
            >
              <div className="p-2 rounded-lg bg-info/10 text-info">
                <FileText className="w-5 h-5" />
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold">Relatórios</p>
                <p className="text-xs text-muted-foreground font-normal">Análises</p>
              </div>
            </Button>
          </div>
        </section>

        {/* SEÇÃO 2: VISÃO GERAL — cards principais */}
        <section>
          <SectionTitle>Visão Geral</SectionTitle>
          <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {stats.map((stat) => (
              <motion.div key={stat.title} variants={item}>
                <Card className="hover:shadow-md transition-shadow cursor-pointer h-full" onClick={() => navigate(stat.path)}>
                  <CardContent className="p-5">
                    <div className="flex justify-between items-start gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground font-medium">{stat.title}</p>
                        <p className="text-2xl font-bold mt-1 truncate">{stat.value}</p>
                      </div>
                      <div className={`p-2.5 rounded-xl ${stat.bg} ${stat.color} shrink-0`}>
                        <stat.icon className="w-5 h-5" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </section>

        {/* SEÇÃO 3: AGENDA DE HOJE — operacional */}
        <section>
          <SectionTitle hint="Atualizado em tempo real">Agenda de Hoje</SectionTitle>
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate("/agenda")}>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-info" />
                Próximos Atendimentos
              </CardTitle>
            </CardHeader>
            <CardContent>
              {upcomingAppointments.length === 0 ? (
                <EmptyState
                  icon={CalendarPlus}
                  title="Nenhum agendamento para hoje"
                  description="Sua agenda está livre. Que tal aproveitar para marcar uma nova consulta?"
                  actionLabel="Abrir Agenda"
                  onAction={() => navigate("/agenda")}
                  compact
                />
              ) : (
                <div className="space-y-2">
                  {upcomingAppointments.map((apt: any) => (
                    <div key={apt.id} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="text-xs font-semibold text-primary">
                            {(apt.patients?.full_name || "?").split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-medium">{apt.patients?.full_name || "Paciente"}</p>
                          <p className="text-xs text-muted-foreground capitalize">{apt.status}</p>
                        </div>
                      </div>
                      <p className="text-sm font-semibold tabular-nums">{apt.appointment_time?.slice(0, 5)}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {/* SEÇÃO 4: GRÁFICOS PRINCIPAIS */}
        {role === "admin" && (
          <section>
            <SectionTitle>Gráficos Principais</SectionTitle>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-success" />
                    Evolução Mensal (R$)
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-2">
                  {monthlyEvolution.every((m: any) => m.receita === 0 && m.despesa === 0) ? (
                    <EmptyState
                      icon={BarChart3}
                      title="Sem movimentações financeiras"
                      description="Registre receitas e despesas para visualizar a evolução dos últimos meses."
                      actionLabel="Ir para Financeiro"
                      onAction={() => navigate("/financeiro")}
                      compact
                    />
                  ) : (
                    <ResponsiveContainer width="100%" height={260}>
                      <AreaChart data={monthlyEvolution} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="hsl(var(--accent))" stopOpacity={0.35} />
                            <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity={0.02} />
                          </linearGradient>
                          <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="hsl(var(--destructive))" stopOpacity={0.25} />
                            <stop offset="100%" stopColor="hsl(var(--destructive))" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid {...gridProps} />
                        <XAxis dataKey="mes" {...axisProps} />
                        <YAxis {...axisProps} tickFormatter={fmtCompactBRL} width={64} />
                        <Tooltip content={<CurrencyTooltip />} cursor={{ stroke: "hsl(var(--border))", strokeDasharray: "4 4" }} />
                        <Legend wrapperStyle={legendStyle} iconType="circle" iconSize={8} />
                        <Area type="monotone" dataKey="receita" stroke="hsl(var(--accent))" strokeWidth={2.5} fill="url(#revGrad)" name="Receita" dot={false} activeDot={{ r: 5, strokeWidth: 0 }} animationDuration={900} animationEasing="ease-out" />
                        <Area type="monotone" dataKey="despesa" stroke="hsl(var(--destructive))" strokeWidth={2.5} fill="url(#expGrad)" name="Despesa" dot={false} activeDot={{ r: 5, strokeWidth: 0 }} animationDuration={900} animationEasing="ease-out" />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <TrendingDown className="w-4 h-4 text-destructive" />
                    Taxa de Cancelamento (%)
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-2">
                  {cancellationData.every((d: any) => d.taxa === 0) ? (
                    <EmptyState
                      icon={TrendingDown}
                      title="Sem cancelamentos registrados"
                      description="Quando houver agendamentos cancelados, a taxa será exibida aqui mês a mês."
                      compact
                    />
                  ) : (
                    <ResponsiveContainer width="100%" height={260}>
                      <AreaChart data={cancellationData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="cancelGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="hsl(var(--destructive))" stopOpacity={0.3} />
                            <stop offset="100%" stopColor="hsl(var(--destructive))" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid {...gridProps} />
                        <XAxis dataKey="mes" {...axisProps} />
                        <YAxis {...axisProps} tickFormatter={(v) => `${v}%`} width={40} />
                        <Tooltip content={<PercentTooltip />} cursor={{ stroke: "hsl(var(--border))", strokeDasharray: "4 4" }} />
                        <Area type="monotone" dataKey="taxa" stroke="hsl(var(--destructive))" strokeWidth={2.5} fill="url(#cancelGrad)" name="Taxa" dot={{ fill: "hsl(var(--destructive))", r: 3, strokeWidth: 0 }} activeDot={{ r: 5, strokeWidth: 0 }} animationDuration={900} animationEasing="ease-out" />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </div>
          </section>
        )}

        {/* Para não-admin: ainda mostrar só taxa de cancelamento */}
        {role !== "admin" && (
          <section>
            <SectionTitle>Gráficos Principais</SectionTitle>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <TrendingDown className="w-4 h-4 text-destructive" />
                  Taxa de Cancelamento (%)
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-2">
                {cancellationData.every((d: any) => d.taxa === 0) ? (
                  <EmptyState icon={TrendingDown} title="Sem cancelamentos registrados" description="A taxa será calculada automaticamente conforme houver cancelamentos." compact />
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={cancellationData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="cancelGradSimple" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="hsl(var(--destructive))" stopOpacity={0.3} />
                          <stop offset="100%" stopColor="hsl(var(--destructive))" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid {...gridProps} />
                      <XAxis dataKey="mes" {...axisProps} />
                      <YAxis {...axisProps} tickFormatter={(v) => `${v}%`} width={40} />
                      <Tooltip content={<PercentTooltip />} cursor={{ stroke: "hsl(var(--border))", strokeDasharray: "4 4" }} />
                      <Area type="monotone" dataKey="taxa" stroke="hsl(var(--destructive))" strokeWidth={2.5} fill="url(#cancelGradSimple)" name="Taxa" dot={{ fill: "hsl(var(--destructive))", r: 3, strokeWidth: 0 }} activeDot={{ r: 5, strokeWidth: 0 }} animationDuration={900} animationEasing="ease-out" />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </section>
        )}

        {/* SEÇÃO 5: INFORMAÇÕES SECUNDÁRIAS — admin only */}
        {role === "admin" && (
          <section>
            <SectionTitle>Informações Secundárias</SectionTitle>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className={pendingCount > 0 ? "cursor-pointer hover:shadow-md transition-shadow border-warning/30" : ""} onClick={() => pendingCount > 0 && navigate("/financeiro")}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-warning" />
                    Pagamentos Pendentes
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {pendingCount === 0 ? (
                    <EmptyState icon={DollarSign} title="Nenhum pagamento pendente" description="Todos os registros financeiros estão em dia." compact />
                  ) : (
                    <div className="text-center py-4">
                      <p className="text-3xl font-bold text-warning">{pendingCount}</p>
                      <p className="text-sm text-muted-foreground mt-1">registros aguardando pagamento</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <Users className="w-4 h-4 text-accent" />
                    Receita por Profissional
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col items-center pt-2">
                  {revenueByDoctor.length === 0 ? (
                    <EmptyState icon={PieIcon} title="Sem receita por profissional" description="Conclua atendimentos com valor para ver a distribuição aqui." compact />
                  ) : (
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie data={revenueByDoctor} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={2} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} animationDuration={700}>
                          {revenueByDoctor.map((entry: any, i: number) => (<Cell key={i} fill={entry.color} stroke="hsl(var(--card))" strokeWidth={2} />))}
                        </Pie>
                        <Tooltip content={<CurrencyTooltip />} />
                        <Legend wrapperStyle={legendStyle} iconType="circle" iconSize={8} />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </div>
          </section>
        )}
      </div>
    </AppLayout>
  );
};

export default Dashboard;
