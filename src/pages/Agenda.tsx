import { useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Clock, UserPlus, Stethoscope, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { NewAppointmentDialog } from "@/components/NewAppointmentDialog";
import { toast } from "@/hooks/use-toast";

const daysOfWeek = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const statusColors: Record<string, string> = {
  agendado: "bg-accent text-accent-foreground",
  confirmado: "bg-info/20 text-info",
  cancelado: "bg-destructive text-destructive-foreground",
  concluido: "bg-success/20 text-success",
};

const Agenda = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<"dia" | "semana" | "mes">("dia");
  const { clinicId, role } = useAuth();
  const queryClient = useQueryClient();

  const selectedDateStr = currentDate.toISOString().split("T")[0];

  const { data: appointments = [], isLoading } = useQuery({
    queryKey: ["agenda-appointments", clinicId, selectedDateStr],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from("appointments")
        .select("*, patients(full_name), services(name, price)")
        .eq("clinic_id", clinicId)
        .eq("appointment_date", selectedDateStr)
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

  const updateStatus = async (id: string, newStatus: string, apt: any) => {
    const { error } = await supabase.from("appointments").update({ status: newStatus }).eq("id", id);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
      return;
    }

    // If completed, auto-generate financial record
    if (newStatus === "concluido" && apt.services?.price) {
      await supabase.from("financial_records").insert({
        clinic_id: clinicId!,
        patient_id: apt.patient_id,
        appointment_id: apt.id,
        amount: apt.services.price,
        type: "receita",
        description: apt.services?.name || "Consulta",
        payment_status: "pendente",
        record_date: apt.appointment_date,
      });
      queryClient.invalidateQueries({ queryKey: ["financial-month"] });
      queryClient.invalidateQueries({ queryKey: ["month-revenue"] });
    }

    queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
    toast({ title: `Status atualizado para "${newStatus}"` });
  };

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

  const goToPrevMonth = () => setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const goToNextMonth = () => setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  const selectDay = (day: number) => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth(), day));

  const todayDay = new Date().getDate();
  const todayMonth = new Date().getMonth();
  const todayYear = new Date().getFullYear();
  const isCurrentMonth = currentDate.getMonth() === todayMonth && currentDate.getFullYear() === todayYear;

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Agenda</h1>
            <p className="text-muted-foreground text-sm">
              {currentDate.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex bg-muted rounded-lg p-0.5">
              {(["dia", "semana", "mes"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-all ${
                    view === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  {v === "dia" ? "Dia" : v === "semana" ? "Semana" : "Mês"}
                </button>
              ))}
            </div>
            <NewAppointmentDialog defaultDate={selectedDateStr} />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">
                  {currentDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
                </CardTitle>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={goToPrevMonth}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={goToNextMonth}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1 text-center">
                {daysOfWeek.map((d) => (
                  <span key={d} className="text-[10px] font-medium text-muted-foreground py-1">{d}</span>
                ))}
                {generateCalendarDays().map((day, i) => (
                  <button
                    key={i}
                    onClick={() => day && selectDay(day)}
                    className={`text-xs py-1.5 rounded-md transition-colors ${
                      day === currentDate.getDate()
                        ? "bg-primary text-primary-foreground font-bold"
                        : isCurrentMonth && day === todayDay
                        ? "ring-1 ring-primary text-foreground"
                        : day ? "hover:bg-muted text-foreground" : ""
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Clock className="w-4 h-4 text-info" />
                Horários do Dia
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <p className="text-sm text-muted-foreground text-center py-4">Carregando...</p>
              ) : appointments.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Nenhum agendamento para este dia.</p>
              ) : (
                <div className="space-y-2">
                  {appointments.map((apt: any, i: number) => (
                    <motion.div
                      key={apt.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.04 }}
                      className="flex items-center gap-4 p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                    >
                      <span className="text-sm font-mono font-medium text-muted-foreground w-12">
                        {apt.appointment_time?.slice(0, 5)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {apt.patients?.full_name || "Paciente"}
                        </p>
                        <div className="flex items-center gap-2 flex-wrap">
                          {apt.doctor_name && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Stethoscope className="w-3 h-3" />
                              {apt.doctor_name}
                            </span>
                          )}
                          {apt.services?.name && (
                            <Badge variant="outline" className="text-[10px] py-0">
                              {apt.services.name}
                            </Badge>
                          )}
                          {apt.creator_name && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <UserPlus className="w-3 h-3" />
                              {apt.creator_name}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {(role === "admin" || role === "medico") && (
                          <Select value={apt.status} onValueChange={(v) => updateStatus(apt.id, v, apt)}>
                            <SelectTrigger className="h-7 w-[120px] text-[10px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="agendado">Agendado</SelectItem>
                              <SelectItem value="confirmado">Confirmado</SelectItem>
                              <SelectItem value="concluido">Concluído</SelectItem>
                              <SelectItem value="cancelado">Cancelado</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                        {role === "recepcionista" && (
                          <Badge className={`text-[10px] ${statusColors[apt.status] || "bg-muted text-muted-foreground"}`}>
                            {apt.status}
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
      </div>
    </AppLayout>
  );
};

export default Agenda;
