import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { AppLayout } from "@/components/AppLayout";
import { EmptyState } from "@/components/EmptyState";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3, Users, TrendingDown, Calendar as CalendarIcon, DollarSign,
  Filter, FileSpreadsheet, FileText, TrendingUp, XCircle, Wallet,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, Legend, LabelList,
} from "recharts";
import { CurrencyTooltip, CountTooltip, gridProps, axisProps, fmtBRL, fmtCompactBRL } from "@/components/charts/chart-theme";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

const COLORS = ["hsl(var(--primary))", "hsl(var(--accent))", "hsl(var(--warning))", "hsl(var(--info))", "hsl(var(--destructive))", "hsl(var(--success))"];
const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

type RangeMode = "month" | "custom";

const Relatorios = () => {
  const { clinicId } = useAuth();
  const today = new Date();
  const [mode, setMode] = useState<RangeMode>("month");
  const [month, setMonth] = useState<number>(today.getMonth());
  const [year, setYear] = useState<number>(today.getFullYear());
  const [customStart, setCustomStart] = useState<Date | undefined>(new Date(today.getFullYear(), today.getMonth(), 1));
  const [customEnd, setCustomEnd] = useState<Date | undefined>(today);
  const [doctorFilter, setDoctorFilter] = useState<string>("all");

  // Resolve range
  const { startDate, endDate, label } = useMemo(() => {
    if (mode === "custom" && customStart && customEnd) {
      return {
        startDate: format(customStart, "yyyy-MM-dd"),
        endDate: format(customEnd, "yyyy-MM-dd"),
        label: `${format(customStart, "dd/MM/yyyy")} a ${format(customEnd, "dd/MM/yyyy")}`,
      };
    }
    const s = new Date(year, month, 1);
    const e = new Date(year, month + 1, 0);
    return {
      startDate: format(s, "yyyy-MM-dd"),
      endDate: format(e, "yyyy-MM-dd"),
      label: `${MONTHS[month]}/${year}`,
    };
  }, [mode, month, year, customStart, customEnd]);

  // Doctors list
  const { data: doctors = [] } = useQuery({
    queryKey: ["report-doctors", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data: roles } = await supabase.from("user_roles").select("user_id").eq("clinic_id", clinicId).eq("role", "medico" as any);
      const ids = (roles ?? []).map(r => r.user_id);
      if (!ids.length) return [];
      const { data: profs } = await supabase.from("profiles").select("user_id, full_name").in("user_id", ids);
      return profs ?? [];
    },
    enabled: !!clinicId,
  });

  // Main report data
  const { data: report } = useQuery({
    queryKey: ["report-main", clinicId, startDate, endDate, doctorFilter],
    queryFn: async () => {
      if (!clinicId) return null;
      let apQuery = supabase.from("appointments").select("id, status, doctor_id, appointment_date, service_id")
        .eq("clinic_id", clinicId).gte("appointment_date", startDate).lte("appointment_date", endDate);
      if (doctorFilter !== "all") apQuery = apQuery.eq("doctor_id", doctorFilter);
      const { data: appts = [] } = await apQuery;

      const apptIds = (appts ?? []).map(a => a.id);
      let finQuery = supabase.from("financial_records").select("amount, type, record_date, appointment_id, payment_status")
        .eq("clinic_id", clinicId).gte("record_date", startDate).lte("record_date", endDate);
      const { data: fins = [] } = await finQuery;

      // Filter financials by doctor via appointment_id
      const apptDoctorMap = new Map((appts ?? []).map(a => [a.id, a.doctor_id]));
      const filteredFins = doctorFilter === "all"
        ? (fins ?? [])
        : (fins ?? []).filter(f => f.appointment_id && apptDoctorMap.get(f.appointment_id) === doctorFilter);

      const totalRevenue = filteredFins.filter(f => f.type === "receita").reduce((s, f) => s + Number(f.amount), 0);
      const totalExpense = filteredFins.filter(f => f.type === "despesa").reduce((s, f) => s + Number(f.amount), 0);
      const totalAppointments = (appts ?? []).length;
      const totalCancelled = (appts ?? []).filter(a => a.status === "cancelado").length;
      const totalConcluded = (appts ?? []).filter(a => a.status === "concluido").length;

      return {
        appts: appts ?? [],
        fins: filteredFins,
        totalRevenue, totalExpense, totalAppointments, totalCancelled, totalConcluded,
        profit: totalRevenue - totalExpense,
      };
    },
    enabled: !!clinicId,
  });

  // Daily series (revenue + expense + appointments)
  const dailySeries = useMemo(() => {
    if (!report) return [];
    const map = new Map<string, { dia: string; receita: number; despesa: number; atendimentos: number }>();
    const start = new Date(startDate); const end = new Date(endDate);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const k = format(d, "yyyy-MM-dd");
      map.set(k, { dia: format(d, "dd/MM"), receita: 0, despesa: 0, atendimentos: 0 });
    }
    report.fins.forEach(f => {
      const e = map.get(f.record_date as string);
      if (e) { if (f.type === "receita") e.receita += Number(f.amount); else e.despesa += Number(f.amount); }
    });
    report.appts.forEach(a => {
      const e = map.get(a.appointment_date as string);
      if (e) e.atendimentos += 1;
    });
    return Array.from(map.values());
  }, [report, startDate, endDate]);

  // Revenue + appointments by doctor
  const { data: byDoctor = [] } = useQuery({
    queryKey: ["report-by-doctor", clinicId, startDate, endDate, doctorFilter],
    queryFn: async () => {
      if (!clinicId || !report) return [];
      const counts: Record<string, { count: number; revenue: number }> = {};
      report.appts.forEach(a => {
        const did = a.doctor_id || "outros";
        counts[did] = counts[did] || { count: 0, revenue: 0 };
        counts[did].count += 1;
      });
      const apptDoctor = new Map(report.appts.map(a => [a.id, a.doctor_id || "outros"]));
      report.fins.filter(f => f.type === "receita").forEach(f => {
        const did = (f.appointment_id && apptDoctor.get(f.appointment_id)) || "outros";
        counts[did] = counts[did] || { count: 0, revenue: 0 };
        counts[did].revenue += Number(f.amount);
      });
      const ids = Object.keys(counts).filter(i => i !== "outros");
      let nameMap: Record<string, string> = { outros: "Sem profissional" };
      if (ids.length) {
        const { data: profs } = await supabase.from("profiles").select("user_id, full_name").in("user_id", ids);
        (profs ?? []).forEach(p => { nameMap[p.user_id] = p.full_name; });
      }
      return Object.entries(counts).map(([id, v], i) => ({
        name: nameMap[id] || "—",
        receita: v.revenue,
        atendimentos: v.count,
        color: COLORS[i % COLORS.length],
      })).sort((a, b) => b.receita - a.receita);
    },
    enabled: !!clinicId && !!report,
  });

  const PieDoctorTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;
    const p = payload[0];
    return (
      <div className="rounded-lg border border-border bg-card px-3 py-2 shadow-lg text-xs">
        <p className="font-semibold text-foreground mb-1 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full" style={{ background: p.payload.color }} />{p.name}
        </p>
        <p className="text-muted-foreground">{fmtBRL(Number(p.value))} · {p.payload.atendimentos} atend.</p>
      </div>
    );
  };


  // Exports
  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text("Relatório da Clínica", 14, 18);
    doc.setFontSize(10); doc.text(`Período: ${label}`, 14, 26);
    autoTable(doc, {
      startY: 32,
      head: [["Indicador", "Valor"]],
      body: [
        ["Total Faturado", fmtBRL(report?.totalRevenue ?? 0)],
        ["Total de Despesas", fmtBRL(report?.totalExpense ?? 0)],
        ["Lucro Estimado", fmtBRL(report?.profit ?? 0)],
        ["Total de Atendimentos", String(report?.totalAppointments ?? 0)],
        ["Concluídos", String(report?.totalConcluded ?? 0)],
        ["Cancelamentos", String(report?.totalCancelled ?? 0)],
      ],
    });
    autoTable(doc, {
      head: [["Profissional", "Atendimentos", "Receita"]],
      body: byDoctor.map(d => [d.name, String(d.atendimentos), fmtBRL(d.receita)]),
    });
    doc.save(`relatorio_${startDate}_${endDate}.pdf`);
  };

  const exportXLSX = () => {
    const wb = XLSX.utils.book_new();
    const resumo = [
      ["Período", label],
      ["Total Faturado", report?.totalRevenue ?? 0],
      ["Total de Despesas", report?.totalExpense ?? 0],
      ["Lucro Estimado", report?.profit ?? 0],
      ["Total de Atendimentos", report?.totalAppointments ?? 0],
      ["Concluídos", report?.totalConcluded ?? 0],
      ["Cancelamentos", report?.totalCancelled ?? 0],
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(resumo), "Resumo");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(byDoctor.map(d => ({
      Profissional: d.name, Atendimentos: d.atendimentos, Receita: d.receita,
    }))), "Por Profissional");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dailySeries), "Diário");
    XLSX.writeFile(wb, `relatorio_${startDate}_${endDate}.xlsx`);
  };

  const years = Array.from({ length: 6 }, (_, i) => today.getFullYear() - i);

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Relatórios</h1>
              <p className="text-muted-foreground text-sm">Análise da clínica · {label}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={exportPDF}><FileText className="w-4 h-4 mr-2" />PDF</Button>
              <Button variant="outline" size="sm" onClick={exportXLSX}><FileSpreadsheet className="w-4 h-4 mr-2" />Excel</Button>
            </div>
          </div>

          {/* Filters */}
          <Card>
            <CardContent className="p-4 flex flex-wrap items-end gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground flex items-center gap-1"><Filter className="w-3 h-3" />Modo</span>
                <Select value={mode} onValueChange={(v: RangeMode) => setMode(v)}>
                  <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="month">Mês/Ano</SelectItem>
                    <SelectItem value="custom">Período personalizado</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {mode === "month" ? (
                <>
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground">Mês</span>
                    <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
                      <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {MONTHS.map((m, i) => <SelectItem key={i} value={String(i)}>{m}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground">Ano</span>
                    <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
                      <SelectTrigger className="w-[110px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground">Início</span>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" size="sm" className={cn("w-[150px] justify-start", !customStart && "text-muted-foreground")}>
                          <CalendarIcon className="w-4 h-4 mr-2" />
                          {customStart ? format(customStart, "dd/MM/yyyy") : "Início"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar mode="single" selected={customStart} onSelect={setCustomStart} locale={ptBR} className={cn("p-3 pointer-events-auto")} />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground">Fim</span>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" size="sm" className={cn("w-[150px] justify-start", !customEnd && "text-muted-foreground")}>
                          <CalendarIcon className="w-4 h-4 mr-2" />
                          {customEnd ? format(customEnd, "dd/MM/yyyy") : "Fim"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar mode="single" selected={customEnd} onSelect={setCustomEnd} locale={ptBR} className={cn("p-3 pointer-events-auto")} />
                      </PopoverContent>
                    </Popover>
                  </div>
                </>
              )}

              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Profissional</span>
                <Select value={doctorFilter} onValueChange={setDoctorFilter}>
                  <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os profissionais</SelectItem>
                    {doctors.map(d => <SelectItem key={d.user_id} value={d.user_id}>{d.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SummaryCard icon={<DollarSign className="w-5 h-5" />} label="Total Faturado" value={fmtBRL(report?.totalRevenue ?? 0)} accent="success" />
          <SummaryCard icon={<CalendarIcon className="w-5 h-5" />} label="Atendimentos" value={String(report?.totalAppointments ?? 0)} sub={`${report?.totalConcluded ?? 0} concluídos`} accent="info" />
          <SummaryCard icon={<XCircle className="w-5 h-5" />} label="Cancelamentos" value={String(report?.totalCancelled ?? 0)} sub={report?.totalAppointments ? `${Math.round(((report?.totalCancelled ?? 0) / report.totalAppointments) * 100)}% do total` : "—"} accent="destructive" />
          <SummaryCard icon={<Wallet className="w-5 h-5" />} label="Lucro Estimado" value={fmtBRL(report?.profit ?? 0)} sub={`Despesas: ${fmtBRL(report?.totalExpense ?? 0)}`} accent={(report?.profit ?? 0) >= 0 ? "success" : "destructive"} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Atendimentos diários */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-info" />Atendimentos no Período
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={dailySeries} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="apptGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={1} />
                      <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.55} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="dia" {...axisProps} />
                  <YAxis {...axisProps} allowDecimals={false} />
                  <Tooltip content={<CountTooltip />} cursor={{ fill: "hsl(var(--muted) / 0.35)" }} />
                  <Bar dataKey="atendimentos" fill="url(#apptGrad)" radius={[6, 6, 0, 0]} name="Atendimentos" animationDuration={900} animationEasing="ease-out">
                    <LabelList dataKey="atendimentos" position="top" style={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} formatter={(v: any) => v > 0 ? v : ""} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Receita por profissional */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Users className="w-4 h-4 text-accent" />Receita por Profissional
              </CardTitle>
            </CardHeader>
            <CardContent>
              {byDoctor.length === 0 ? (
                <EmptyState icon={Users} title="Sem dados no período" description="Nenhum atendimento concluído com profissional vinculado para os filtros selecionados." compact />
              ) : (
                <div className="space-y-3">
                  {byDoctor.map((d, i) => (
                    <div key={i} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full" style={{ background: d.color }} />
                          {d.name}
                        </span>
                        <span className="text-muted-foreground">{d.atendimentos} atend. · <strong className="text-foreground">{fmtBRL(d.receita)}</strong></span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{
                          width: `${Math.max(2, (d.receita / Math.max(...byDoctor.map(x => x.receita), 1)) * 100)}%`,
                          background: d.color,
                        }} />
                      </div>
                    </div>
                  ))}
                </div>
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
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={dailySeries} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revGradRel" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--success))" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="hsl(var(--success))" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="expGradRel" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--destructive))" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="hsl(var(--destructive))" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="dia" {...axisProps} />
                  <YAxis {...axisProps} tickFormatter={fmtCompactBRL} width={64} />
                  <Tooltip content={<CurrencyTooltip />} cursor={{ stroke: "hsl(var(--border))", strokeDasharray: "4 4" }} />
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} iconType="circle" iconSize={8} />
                  <Area type="monotone" dataKey="receita" stroke="hsl(var(--success))" strokeWidth={2.5} fill="url(#revGradRel)" name="Receita" dot={false} activeDot={{ r: 5, strokeWidth: 0 }} animationDuration={900} animationEasing="ease-out" />
                  <Area type="monotone" dataKey="despesa" stroke="hsl(var(--destructive))" strokeWidth={2.5} fill="url(#expGradRel)" name="Despesa" dot={false} activeDot={{ r: 5, strokeWidth: 0 }} animationDuration={900} animationEasing="ease-out" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Distribuição por profissional (pizza) */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-warning" />Distribuição da Receita
              </CardTitle>
            </CardHeader>
            <CardContent>
              {byDoctor.length === 0 ? (
                <EmptyState icon={BarChart3} title="Sem dados para exibir" description="A distribuição da receita aparecerá quando houver atendimentos no período." compact />
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={byDoctor} cx="50%" cy="50%" innerRadius={55} outerRadius={90} dataKey="receita" nameKey="name" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                      {byDoctor.map((entry, i) => (<Cell key={i} fill={entry.color} />))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: any, n: any, p: any) => [`${fmtBRL(Number(v))} · ${p.payload.atendimentos} atend.`, p.payload.name]} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
};

const SummaryCard = ({ icon, label, value, sub, accent }: { icon: React.ReactNode; label: string; value: string; sub?: string; accent: "success" | "destructive" | "info" | "warning" }) => (
  <Card>
    <CardContent className="p-5 flex items-start justify-between gap-3">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground font-medium">{label}</p>
        <p className="text-2xl font-bold text-foreground">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
      <div className={cn("p-2 rounded-lg",
        accent === "success" && "bg-success/10 text-success",
        accent === "destructive" && "bg-destructive/10 text-destructive",
        accent === "info" && "bg-info/10 text-info",
        accent === "warning" && "bg-warning/10 text-warning",
      )}>{icon}</div>
    </CardContent>
  </Card>
);

export default Relatorios;
