import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Users,
  CalendarCheck,
  CalendarClock,
  DollarSign,
  TrendingUp,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { clinicId } = useAuth();

  const { data: patientCount = 0 } = useQuery({
    queryKey: ["patient-count", clinicId],
    queryFn: async () => {
      if (!clinicId) return 0;
      const { count } = await supabase
        .from("patients")
        .select("*", { count: "exact", head: true })
        .eq("clinic_id", clinicId);
      return count ?? 0;
    },
    enabled: !!clinicId,
  });

  const today = new Date().toISOString().split("T")[0];

  const { data: todayAppointments = 0 } = useQuery({
    queryKey: ["today-appointments", clinicId, today],
    queryFn: async () => {
      if (!clinicId) return 0;
      const { count } = await supabase
        .from("appointments")
        .select("*", { count: "exact", head: true })
        .eq("clinic_id", clinicId)
        .eq("appointment_date", today);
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
      const { count } = await supabase
        .from("appointments")
        .select("*", { count: "exact", head: true })
        .eq("clinic_id", clinicId)
        .gte("appointment_date", today)
        .lte("appointment_date", endOfWeek.toISOString().split("T")[0]);
      return count ?? 0;
    },
    enabled: !!clinicId,
  });

  const { data: monthRevenue = 0 } = useQuery({
    queryKey: ["month-revenue", clinicId],
    queryFn: async () => {
      if (!clinicId) return 0;
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      const { data } = await supabase
        .from("financial_records")
        .select("amount")
        .eq("clinic_id", clinicId)
        .eq("type", "receita")
        .gte("record_date", startOfMonth.toISOString().split("T")[0]);
      return data?.reduce((sum, r) => sum + Number(r.amount), 0) ?? 0;
    },
    enabled: !!clinicId,
  });

  const stats = [
    {
      title: "Total Pacientes",
      value: patientCount.toString(),
      icon: Users,
      color: "text-primary",
      path: "/pacientes",
    },
    {
      title: "Consultas Hoje",
      value: todayAppointments.toString(),
      icon: CalendarCheck,
      color: "text-accent",
      path: "/agenda",
    },
    {
      title: "Próximos Agend.",
      value: weekAppointments.toString(),
      icon: CalendarClock,
      color: "text-info",
      path: "/agenda",
    },
    {
      title: "Receita do Mês",
      value: `R$ ${monthRevenue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
      icon: DollarSign,
      color: "text-success",
      path: "/financeiro",
    },
  ];

  const { data: upcomingAppointments = [] } = useQuery({
    queryKey: ["upcoming-appointments", clinicId, today],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from("appointments")
        .select("*, patients(full_name)")
        .eq("clinic_id", clinicId)
        .eq("appointment_date", today)
        .order("appointment_time", { ascending: true })
        .limit(5);
      return data ?? [];
    },
    enabled: !!clinicId,
  });

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground text-sm">Visão geral da sua clínica</p>
        </div>

        {/* Stats */}
        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {stats.map((stat) => (
            <motion.div key={stat.title} variants={item}>
              <Card
                className="hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => navigate(stat.path)}
              >
                <CardContent className="p-5">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-sm text-muted-foreground">{stat.title}</p>
                      <p className="text-2xl font-bold mt-1">{stat.value}</p>
                    </div>
                    <div className={`p-2.5 rounded-xl bg-muted ${stat.color}`}>
                      <stat.icon className="w-5 h-5" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>

        {/* Upcoming Appointments */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card
            className="cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate("/agenda")}
          >
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-info" />
                Próximos Agendamentos de Hoje
              </CardTitle>
            </CardHeader>
            <CardContent>
              {upcomingAppointments.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  Nenhum agendamento para hoje.
                </p>
              ) : (
                <div className="space-y-3">
                  {upcomingAppointments.map((apt: any) => (
                    <div
                      key={apt.id}
                      className="flex items-center justify-between py-2 border-b border-border last:border-0"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="text-xs font-semibold text-primary">
                            {(apt.patients?.full_name || "?")
                              .split(" ")
                              .map((n: string) => n[0])
                              .join("")
                              .slice(0, 2)}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-medium">
                            {apt.patients?.full_name || "Paciente"}
                          </p>
                          <p className="text-xs text-muted-foreground capitalize">{apt.status}</p>
                        </div>
                      </div>
                      <p className="text-sm font-medium">{apt.appointment_time?.slice(0, 5)}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-warning" />
                Ações Rápidas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {[
                  { label: "Cadastrar Paciente", path: "/pacientes", icon: Users },
                  { label: "Novo Agendamento", path: "/agenda", icon: CalendarCheck },
                  { label: "Registros Financeiros", path: "/financeiro", icon: DollarSign },
                  { label: "Ver Relatórios", path: "/relatorios", icon: TrendingUp },
                ].map((action) => (
                  <button
                    key={action.path}
                    onClick={() => navigate(action.path)}
                    className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted w-full text-left transition-colors"
                  >
                    <action.icon className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium">{action.label}</span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
};

export default Dashboard;
