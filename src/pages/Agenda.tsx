import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Clock, UserPlus, Stethoscope, AlertTriangle, Filter, CalendarPlus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AppLayout } from "@/components/AppLayout";
import { EmptyState } from "@/components/EmptyState";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { NewAppointmentDialog } from "@/components/NewAppointmentDialog";
import { AppointmentDetailsDialog } from "@/components/AppointmentDetailsDialog";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { ListPagination } from "@/components/ListPagination";
import { Input } from "@/components/ui/input";
import { useDebounced } from "@/hooks/usePatientSearch";

const LIST_PAGE_SIZE = 20;

const daysOfWeek = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const statusColors: Record<string, string> = {
  agendado: "bg-info/15 text-info border-info/30",
  confirmado: "bg-primary/15 text-primary border-primary/30",
  concluido: "bg-success/15 text-success border-success/30",
  cancelado: "bg-destructive/15 text-destructive border-destructive/30",
};

const statusBorder: Record<string, string> = {
  agendado: "border-l-info",
  confirmado: "border-l-primary",
  concluido: "border-l-success",
  cancelado: "border-l-destructive",
};

const statusDot: Record<string, string> = {
  agendado: "bg-info",
  confirmado: "bg-primary",
  concluido: "bg-success",
  cancelado: "bg-destructive",
};

const statusLabel: Record<string, string> = {
  agendado: "Agendado",
  confirmado: "Confirmado",
  concluido: "Concluído",
  cancelado: "Cancelado",
};

function toDateStr(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function startOfWeek(d: Date) {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  c.setDate(c.getDate() - c.getDay()); // Sunday
  return c;
}

function timeToMinutes(time: string): number {
  const [h, m] = (time || "00:00").split(":").map(Number);
  return h * 60 + m;
}

const Agenda = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<"dia" | "semana" | "mes" | "lista">("dia");
  const [filterDoctor, setFilterDoctor] = useState("todos");
  const [selectedApt, setSelectedApt] = useState<any | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const { clinicId } = useAuth();
  const queryClient = useQueryClient();

  const selectedDateStr = toDateStr(currentDate);

  // Compute range depending on view
  const { rangeStart, rangeEnd } = useMemo(() => {
    if (view === "dia") {
      return { rangeStart: selectedDateStr, rangeEnd: selectedDateStr };
    }
    if (view === "semana") {
      const s = startOfWeek(currentDate);
      const e = new Date(s);
      e.setDate(s.getDate() + 6);
      return { rangeStart: toDateStr(s), rangeEnd: toDateStr(e) };
    }
    // mes
    const s = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const e = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
    return { rangeStart: toDateStr(s), rangeEnd: toDateStr(e) };
  }, [view, selectedDateStr, currentDate]);

  const { data: doctors = [] } = useQuery({
    queryKey: ["doctors-filter", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data: roles } = await supabase.from("user_roles").select("user_id").eq("clinic_id", clinicId).eq("role", "medico");
      if (!roles || roles.length === 0) return [];
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", roles.map(r => r.user_id));
      return profiles ?? [];
    },
    enabled: !!clinicId,
  });

  const { data: appointments = [], isLoading } = useQuery({
    queryKey: ["agenda-appointments", clinicId, rangeStart, rangeEnd],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from("appointments")
        .select("*, patients(full_name), services(name, price, duration_minutes)")
        .eq("clinic_id", clinicId)
        .gte("appointment_date", rangeStart)
        .lte("appointment_date", rangeEnd)
        .order("appointment_date", { ascending: true })
        .order("appointment_time", { ascending: true });
      if (!data) return [];
      const creatorIds = [...new Set(data.map((a) => a.created_by_user_id).filter(Boolean))];
      const doctorIds = [...new Set(data.map((a) => a.doctor_id).filter(Boolean))];
      const allIds = [...new Set([...creatorIds, ...doctorIds])];
      let profilesMap: Record<string, string> = {};
      if (allIds.length > 0) {
        const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", allIds);
        if (profiles) profilesMap = Object.fromEntries(profiles.map((p) => [p.user_id, p.full_name]));
      }
      return data.map((a) => ({
        ...a,
        creator_name: profilesMap[a.created_by_user_id ?? ""] || null,
        doctor_name: profilesMap[a.doctor_id ?? ""] || null,
      }));
    },
    enabled: !!clinicId,
  });

  // Visão em lista: paginação no servidor com busca por paciente, status e profissional
  const [listSearch, setListSearch] = useState("");
  const [listStatus, setListStatus] = useState("todos");
  const [listPage, setListPage] = useState(1);
  const debouncedListSearch = useDebounced(listSearch.trim(), 300);

  const { data: listData, isLoading: listLoading } = useQuery({
    queryKey: ["agenda-list", clinicId, debouncedListSearch, listStatus, filterDoctor, listPage],
    queryFn: async () => {
      if (!clinicId) return { rows: [], total: 0 };
      const from = (listPage - 1) * LIST_PAGE_SIZE;
      const patientsSel = debouncedListSearch ? "patients!inner(full_name)" : "patients(full_name)";
      let q = supabase
        .from("appointments")
        .select(`*, ${patientsSel}, services(name, price, duration_minutes)`, { count: "exact" })
        .eq("clinic_id", clinicId)
        .order("appointment_date", { ascending: false })
        .order("appointment_time", { ascending: false })
        .range(from, from + LIST_PAGE_SIZE - 1);
      if (debouncedListSearch) q = q.ilike("patients.full_name", `%${debouncedListSearch}%`);
      if (listStatus !== "todos") q = q.eq("status", listStatus as any);
      if (filterDoctor !== "todos") q = q.eq("doctor_id", filterDoctor);
      const { data, count } = await q;
      const rows = (data ?? []) as any[];
      const ids = [...new Set(rows.flatMap((a) => [a.doctor_id, a.created_by_user_id]).filter(Boolean))];
      let map: Record<string, string> = {};
      if (ids.length) {
        const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", ids);
        map = Object.fromEntries((profiles ?? []).map((p) => [p.user_id, p.full_name]));
      }
      return {
        rows: rows.map((a) => ({ ...a, doctor_name: map[a.doctor_id ?? ""] || null, creator_name: map[a.created_by_user_id ?? ""] || null })),
        total: count ?? 0,
      };
    },
    enabled: !!clinicId && view === "lista",
    placeholderData: (prev) => prev,
  });
  const listRows = listData?.rows ?? [];
  const listTotal = listData?.total ?? 0;

  const filteredAppointments = useMemo(() => {
    if (filterDoctor === "todos") return appointments;
    return appointments.filter((a: any) => a.doctor_id === filterDoctor);
  }, [appointments, filterDoctor]);

  const dayAppointments = useMemo(
    () => filteredAppointments.filter((a: any) => a.appointment_date === selectedDateStr),
    [filteredAppointments, selectedDateStr]
  );

  // Conflict detection (across whatever is currently loaded)
  const conflicts = useMemo(() => {
    const conflictIds = new Set<string>();
    // group by date
    const byDate: Record<string, any[]> = {};
    filteredAppointments.forEach((a: any) => {
      if (a.status === "cancelado") return;
      (byDate[a.appointment_date] ||= []).push(a);
    });
    Object.values(byDate).forEach((list) => {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i], b = list[j];
          if (a.doctor_id && a.doctor_id === b.doctor_id) {
            const aDur = a.services?.duration_minutes || 30;
            const bDur = b.services?.duration_minutes || 30;
            const aStart = timeToMinutes(a.appointment_time);
            const bStart = timeToMinutes(b.appointment_time);
            if (aStart < bStart + bDur && bStart < aStart + aDur) {
              conflictIds.add(a.id);
              conflictIds.add(b.id);
            }
          }
        }
      }
    });
    return conflictIds;
  }, [filteredAppointments]);

  const generateCalendarDays = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(i);
    return days;
  };

  const goPrev = () => {
    if (view === "dia") setCurrentDate((d) => { const c = new Date(d); c.setDate(c.getDate() - 1); return c; });
    else if (view === "semana") setCurrentDate((d) => { const c = new Date(d); c.setDate(c.getDate() - 7); return c; });
    else setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  };
  const goNext = () => {
    if (view === "dia") setCurrentDate((d) => { const c = new Date(d); c.setDate(c.getDate() + 1); return c; });
    else if (view === "semana") setCurrentDate((d) => { const c = new Date(d); c.setDate(c.getDate() + 7); return c; });
    else setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  };
  const goToday = () => setCurrentDate(new Date());
  const selectDay = (day: number) => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth(), day));

  const todayStr = toDateStr(new Date());

  // Week grid data
  const weekDays = useMemo(() => {
    if (view !== "semana") return [];
    const s = startOfWeek(currentDate);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(s);
      d.setDate(s.getDate() + i);
      return d;
    });
  }, [view, currentDate]);

  const appointmentsByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    filteredAppointments.forEach((a: any) => (map[a.appointment_date] ||= []).push(a));
    return map;
  }, [filteredAppointments]);

  const headerSubtitle = useMemo(() => {
    if (view === "dia") {
      return currentDate.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    }
    if (view === "semana") {
      const s = startOfWeek(currentDate);
      const e = new Date(s); e.setDate(s.getDate() + 6);
      return `Semana de ${s.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })} a ${e.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}`;
    }
    return currentDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  }, [view, currentDate]);

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Agenda</h1>
            <p className="text-muted-foreground text-sm capitalize">{headerSubtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex bg-muted rounded-lg p-0.5">
              {(["dia", "semana", "mes", "lista"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-all ${
                    view === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  {v === "dia" ? "Dia" : v === "semana" ? "Semana" : v === "mes" ? "Mês" : "Lista"}
                </button>
              ))}
            </div>
            <NewAppointmentDialog defaultDate={selectedDateStr} />
          </div>
        </div>

        {/* Navigation bar */}
        <div className="flex flex-wrap items-center gap-2">
          {view !== "lista" && <><Button variant="outline" size="sm" onClick={goPrev}><ChevronLeft className="w-4 h-4" /></Button>
          <Button variant="outline" size="sm" onClick={goToday}>Hoje</Button>
          <Button variant="outline" size="sm" onClick={goNext}><ChevronRight className="w-4 h-4" /></Button></>}
          {doctors.length > 0 && (
            <div className="flex items-center gap-2 sm:ml-2 max-sm:w-full">
              <Filter className="w-4 h-4 text-muted-foreground" />
              <Select value={filterDoctor} onValueChange={setFilterDoctor}>
                <SelectTrigger className="w-52 max-sm:flex-1 max-sm:w-auto"><SelectValue placeholder="Filtrar por profissional" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os profissionais</SelectItem>
                  {doctors.map((d: any) => (
                    <SelectItem key={d.user_id} value={d.user_id}>{d.full_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {/* Conflict Warning */}
        {view !== "lista" && conflicts.size > 0 && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-warning/10 border border-warning/30 text-sm text-warning">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span><strong>{conflicts.size / 2} conflito(s)</strong> de horário detectado(s) no período visualizado.</span>
          </div>
        )}

        {/* DIA */}
        {view === "dia" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold capitalize">
                  {currentDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-7 gap-1 text-center">
                  {daysOfWeek.map((d) => (
                    <span key={d} className="text-[10px] font-medium text-muted-foreground py-1">{d}</span>
                  ))}
                  {generateCalendarDays().map((day, i) => {
                    const dStr = day ? toDateStr(new Date(currentDate.getFullYear(), currentDate.getMonth(), day)) : "";
                    const count = day ? (appointmentsByDate[dStr]?.length ?? 0) : 0;
                    return (
                      <button
                        key={i}
                        onClick={() => day && selectDay(day)}
                        className={`relative text-xs py-1.5 rounded-md transition-colors ${
                          day === currentDate.getDate()
                            ? "bg-primary text-primary-foreground font-bold"
                            : dStr === todayStr
                            ? "ring-1 ring-primary text-foreground"
                            : day ? "hover:bg-muted text-foreground" : ""
                        }`}
                      >
                        {day}
                        {count > 0 && day !== currentDate.getDate() && (
                          <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Clock className="w-4 h-4 text-info" />
                  Horários do Dia ({dayAppointments.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <LoadingSkeleton variant="list" rows={4} />
                ) : dayAppointments.length === 0 ? (
                  <EmptyState
                    icon={CalendarPlus}
                    title="Nenhum agendamento para este dia"
                    description="Use o botão “Novo Agendamento” para reservar um horário com um paciente."
                    compact
                  />
                ) : (
                  <div className="space-y-2">
                    {dayAppointments.map((apt: any, i: number) => {
                      const hasConflict = conflicts.has(apt.id);
                      return (
                        <motion.button
                          key={apt.id}
                          type="button"
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.04 }}
                          onClick={() => { setSelectedApt(apt); setDetailsOpen(true); }}
                          className={`w-full text-left flex items-center gap-4 p-3 rounded-lg border border-l-4 hover:bg-muted/50 hover:shadow-sm transition-all ${statusBorder[apt.status] || "border-l-muted"} ${hasConflict ? "ring-1 ring-warning/40 bg-warning/5" : ""}`}
                        >
                          <span className="text-sm font-mono font-medium text-foreground w-12">
                            {apt.appointment_time?.slice(0, 5)}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium truncate">{apt.patients?.full_name || "Paciente"}</p>
                              {hasConflict && <AlertTriangle className="w-3.5 h-3.5 text-warning flex-shrink-0" />}
                            </div>
                            <div className="flex items-center gap-2 flex-wrap mt-0.5">
                              {apt.doctor_name && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Stethoscope className="w-3 h-3" />{apt.doctor_name}
                                </span>
                              )}
                              {apt.services?.name && (
                                <Badge variant="outline" className="text-[10px] py-0">{apt.services.name}</Badge>
                              )}
                              {apt.services?.duration_minutes && (
                                <span className="text-[10px] text-muted-foreground">{apt.services.duration_minutes}min</span>
                              )}
                              {apt.creator_name && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <UserPlus className="w-3 h-3" />{apt.creator_name}
                                </span>
                              )}
                            </div>
                          </div>
                          <Badge variant="outline" className={`text-[10px] border ${statusColors[apt.status] || "bg-muted text-muted-foreground"}`}>
                            {statusLabel[apt.status] || apt.status}
                          </Badge>
                        </motion.button>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* SEMANA */}
        {view === "semana" && (
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <div className="grid grid-cols-7 min-w-[900px]">
                {weekDays.map((d) => {
                  const dStr = toDateStr(d);
                  const list = appointmentsByDate[dStr] ?? [];
                  const isToday = dStr === todayStr;
                  return (
                    <div key={dStr} className="border-r last:border-r-0 border-border">
                      <button
                        onClick={() => { setCurrentDate(d); setView("dia"); }}
                        className={`w-full text-left px-3 py-2 border-b border-border sticky top-0 bg-card hover:bg-muted/40 transition-colors ${isToday ? "bg-primary/5" : ""}`}
                      >
                        <p className="text-[10px] uppercase font-medium text-muted-foreground">
                          {daysOfWeek[d.getDay()]}
                        </p>
                        <p className={`text-lg font-semibold ${isToday ? "text-primary" : "text-foreground"}`}>
                          {d.getDate()}
                        </p>
                      </button>
                      <div className="p-2 space-y-1 min-h-[420px]">
                        {list.length === 0 ? (
                          <p className="text-[10px] text-muted-foreground text-center pt-4">—</p>
                        ) : (
                          list.map((apt: any) => (
                            <button
                              key={apt.id}
                              onClick={() => { setSelectedApt(apt); setDetailsOpen(true); }}
                              className={`w-full text-left p-2 rounded-md border border-l-2 bg-card hover:shadow-sm transition-all ${statusBorder[apt.status] || "border-l-muted"} ${conflicts.has(apt.id) ? "ring-1 ring-warning/40" : ""}`}
                            >
                              <p className="text-[11px] font-mono font-medium text-foreground">
                                {apt.appointment_time?.slice(0, 5)}
                              </p>
                              <p className="text-xs font-medium truncate">{apt.patients?.full_name || "Paciente"}</p>
                              {apt.doctor_name && (
                                <p className="text-[10px] text-muted-foreground truncate">{apt.doctor_name}</p>
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* MÊS */}
        {view === "mes" && (
          <Card>
            <CardContent className="p-3">
              <div className="grid grid-cols-7 gap-1 text-center mb-1">
                {daysOfWeek.map((d) => (
                  <span key={d} className="text-[11px] font-medium text-muted-foreground py-1">{d}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {generateCalendarDays().map((day, i) => {
                  if (!day) return <div key={i} className="min-h-[92px] rounded-md bg-muted/20" />;
                  const dStr = toDateStr(new Date(currentDate.getFullYear(), currentDate.getMonth(), day));
                  const list = appointmentsByDate[dStr] ?? [];
                  const isToday = dStr === todayStr;
                  return (
                    <button
                      key={i}
                      onClick={() => { setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth(), day)); setView("dia"); }}
                      className={`min-h-[92px] p-1.5 rounded-md border text-left transition-colors hover:bg-muted/40 ${isToday ? "border-primary bg-primary/5" : "border-border"}`}
                    >
                      <p className={`text-xs font-semibold mb-1 ${isToday ? "text-primary" : "text-foreground"}`}>{day}</p>
                      <div className="space-y-0.5">
                        {list.slice(0, 3).map((apt: any) => (
                          <div key={apt.id} className="flex items-center gap-1 text-[10px] truncate">
                            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${statusDot[apt.status] || "bg-muted"}`} />
                            <span className="font-mono">{apt.appointment_time?.slice(0, 5)}</span>
                            <span className="truncate text-muted-foreground">{apt.patients?.full_name || "—"}</span>
                          </div>
                        ))}
                        {list.length > 3 && (
                          <p className="text-[10px] text-muted-foreground pl-2">+{list.length - 3}</p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* LISTA (paginada no servidor) */}
        {view === "lista" && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por nome do paciente..."
                    value={listSearch}
                    onChange={(e) => { setListSearch(e.target.value); setListPage(1); }}
                    className="pl-9"
                  />
                </div>
                <Select value={listStatus} onValueChange={(v) => { setListStatus(v); setListPage(1); }}>
                  <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos os status</SelectItem>
                    {Object.entries(statusLabel).map(([k, l]) => (
                      <SelectItem key={k} value={k}>{l}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {listLoading ? (
                <LoadingSkeleton variant="list" rows={5} />
              ) : listRows.length === 0 ? (
                <EmptyState
                  icon={CalendarPlus}
                  title="Nenhum agendamento encontrado"
                  description={debouncedListSearch ? `Sem resultados para "${debouncedListSearch}".` : "Não há agendamentos com os filtros atuais."}
                />
              ) : (
                <div className="divide-y rounded-md border">
                  {listRows.map((apt: any) => (
                    <button
                      key={apt.id}
                      type="button"
                      onClick={() => { setSelectedApt(apt); setDetailsOpen(true); }}
                      className={`w-full text-left flex items-center gap-4 p-3 hover:bg-muted/50 transition-colors border-l-4 ${statusBorder[apt.status] ?? ""}`}
                    >
                      <div className="w-24 flex-shrink-0">
                        <p className="text-sm font-medium">{new Date(apt.appointment_date + "T00:00:00").toLocaleDateString("pt-BR")}</p>
                        <p className="text-xs text-muted-foreground">{apt.appointment_time?.slice(0, 5)}</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{apt.patients?.full_name ?? "—"}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {apt.services?.name ?? "Sem serviço"}{apt.doctor_name ? ` · ${apt.doctor_name}` : ""}
                        </p>
                      </div>
                      <Badge variant="outline" className={statusColors[apt.status]}>{statusLabel[apt.status] ?? apt.status}</Badge>
                    </button>
                  ))}
                </div>
              )}
              <ListPagination
                page={listPage}
                pageSize={LIST_PAGE_SIZE}
                total={listTotal}
                onPageChange={setListPage}
                itemLabel="agendamentos"
              />
            </CardContent>
          </Card>
        )}


        <AppointmentDetailsDialog
          appointment={selectedApt}
          open={detailsOpen}
          onOpenChange={(o) => { setDetailsOpen(o); if (!o) setSelectedApt(null); }}
        />
      </div>
    </AppLayout>
  );
};

export default Agenda;
