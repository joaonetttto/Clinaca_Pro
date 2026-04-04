import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Users, TrendingDown, Calendar, DollarSign, Filter } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line,
} from "recharts";

const COLORS = ["hsl(var(--primary))", "hsl(var(--accent))", "hsl(var(--warning))", "hsl(var(--info))", "hsl(var(--destructive))"];

const Relatorios = () => {
  const { clinicId } = useAuth();
  const [months, setMonths] = useState(6);

  // Appointments by month
  const { data: appointmentsByMonth = [] } = useQuery({
    queryKey: ["report-appointments", clinicId, months],
    queryFn: async () => {
      if (!clinicId) return [];
      const result: { periodo: string; atendimentos: number }[] = [];
      for (let i = months - 1; i >= 0; i--) {
        const d = new Date(); d.setMonth(d.getMonth() - i); d.setDate(1);
        const start = d.toISOString().split("T")[0];
        const end = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split("T")[0];
        const { count } = await supabase.from("appointments").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId).gte("appointment_date", start).lte("appointment_date", end);
        result.push({ periodo: d.toLocaleDateString("pt-BR", { month: "short" }), atendimentos: count ?? 0 });
      }
      return result;
    },
    enabled: !!clinicId,
  });

  // Revenue by doctor
  const { data: revenueByDoctor = [] } = useQuery({
    queryKey: ["report-revenue-doctor", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data: records } = await supabase.from("financial_records").select("*, appointments(doctor_id)").eq("clinic_id", clinicId).eq("type", "receita");
      if (!records) return [];
      const doctorRevenue: Record<string, number> = {};
      records.forEach((r: any) => {
        const did = r.appointments?.doctor_id || "outros";
        doctorRevenue[did] = (doctorRevenue[did] || 0) + Number(r.amount);
      });
      const ids = Object.keys(doctorRevenue).filter(id => id !== "outros");
      let nameMap: Record<string, string> = { outros: "Outros" };
      if (ids.length > 0) {
        const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", ids);
        if (profiles) nameMap = { ...nameMap, ...Object.fromEntries(profiles.map(p => [p.user_id, p.full_name])) };
      }
      return Object.entries(doctorRevenue).map(([id, value], i) => ({ name: nameMap[id] || "—", value, color: COLORS[i % COLORS.length] }));
    },
    enabled: !!clinicId,
  });

  // Cancellation rate
  const { data: cancellationRate = [] } = useQuery({
    queryKey: ["report-cancellation", clinicId, months],
    queryFn: async () => {
      if (!clinicId) return [];
      const result: { mes: string; taxa: number }[] = [];
      for (let i = months - 1; i >= 0; i--) {
        const d = new Date(); d.setMonth(d.getMonth() - i); d.setDate(1);
        const start = d.toISOString().split("T")[0];
        const end = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split("T")[0];
        const { count: total } = await supabase.from("appointments").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId).gte("appointment_date", start).lte("appointment_date", end);
        const { count: cancelled } = await supabase.from("appointments").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId).eq("status", "cancelado").gte("appointment_date", start).lte("appointment_date", end);
        result.push({ mes: d.toLocaleDateString("pt-BR", { month: "short" }), taxa: total && total > 0 ? Math.round(((cancelled ?? 0) / total) * 100) : 0 });
      }
      return result;
    },
    enabled: !!clinicId,
  });

  // Revenue by month
  const { data: revenueByMonth = [] } = useQuery({
    queryKey: ["report-revenue-month", clinicId, months],
    queryFn: async () => {
      if (!clinicId) return [];
      const result: { mes: string; receita: number; despesa: number }[] = [];
      for (let i = months - 1; i >= 0; i--) {
        const d = new Date(); d.setMonth(d.getMonth() - i); d.setDate(1);
        const start = d.toISOString().split("T")[0];
        const end = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split("T")[0];
        const { data } = await supabase.from("financial_records").select("amount, type").eq("clinic_id", clinicId).gte("record_date", start).lte("record_date", end);
        const receita = (data ?? []).filter(r => r.type === "receita").reduce((s, r) => s + Number(r.amount), 0);
        const despesa = (data ?? []).filter(r => r.type === "despesa").reduce((s, r) => s + Number(r.amount), 0);
        result.push({ mes: d.toLocaleDateString("pt-BR", { month: "short" }), receita, despesa });
      }
      return result;
    },
    enabled: !!clinicId,
  });

  const tooltipStyle = { background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" };

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Relatórios</h1>
            <p className="text-muted-foreground text-sm">Indicadores e análises da clínica com dados reais</p>
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Últimos</span>
            <Input type="number" min="1" max="12" value={months} onChange={(e) => setMonths(Math.max(1, Math.min(12, parseInt(e.target.value) || 6)))} className="w-16" />
            <span className="text-sm text-muted-foreground">meses</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Atendimentos por Período */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Calendar className="w-4 h-4 text-info" />Atendimentos por Período
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={appointmentsByMonth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="periodo" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="atendimentos" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Receita por Profissional */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Users className="w-4 h-4 text-accent" />Receita por Profissional
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center">
              {revenueByDoctor.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8">Sem dados</p>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={revenueByDoctor} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value" label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}>
                      {revenueByDoctor.map((entry: any, i: number) => (<Cell key={i} fill={entry.color} />))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Receita vs Despesa */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-success" />Receita vs Despesa
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={revenueByMonth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="mes" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="receita" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} name="Receita" />
                  <Bar dataKey="despesa" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} name="Despesa" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Taxa de Cancelamento */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-destructive" />Taxa de Cancelamento (%)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={cancellationRate}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="mes" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="taxa" stroke="hsl(var(--destructive))" strokeWidth={2} dot={{ fill: "hsl(var(--destructive))", r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
};

export default Relatorios;
