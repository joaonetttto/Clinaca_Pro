import { useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Plus, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AppLayout } from "@/components/AppLayout";

const daysOfWeek = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const todayAppointments = [
  { time: "08:00", patient: "Maria Silva", doctor: "Dr. Carlos", type: "Consulta", status: "Confirmado" },
  { time: "08:30", patient: "João Santos", doctor: "Dra. Ana", type: "Retorno", status: "Confirmado" },
  { time: "09:00", patient: "—", doctor: "", type: "", status: "Livre" },
  { time: "09:30", patient: "Pedro Lima", doctor: "Dr. Carlos", type: "Exame", status: "Pendente" },
  { time: "10:00", patient: "Ana Costa", doctor: "Dra. Ana", type: "Consulta", status: "Confirmado" },
  { time: "10:30", patient: "Carla Mendes", doctor: "Dr. Carlos", type: "Consulta", status: "Cancelado" },
  { time: "11:00", patient: "—", doctor: "", type: "", status: "Livre" },
  { time: "11:30", patient: "Roberto Alves", doctor: "Dra. Ana", type: "Retorno", status: "Realizado" },
  { time: "14:00", patient: "Laura Dias", doctor: "Dr. Carlos", type: "Consulta", status: "Confirmado" },
  { time: "14:30", patient: "Fernando Reis", doctor: "Dra. Ana", type: "Consulta", status: "Confirmado" },
];

const statusColors: Record<string, string> = {
  Confirmado: "bg-accent text-accent-foreground",
  Cancelado: "bg-destructive text-destructive-foreground",
  Realizado: "bg-primary text-primary-foreground",
  Pendente: "bg-warning text-warning-foreground",
  Livre: "bg-muted text-muted-foreground",
};

const Agenda = () => {
  const [currentDate] = useState(new Date(2026, 1, 16));
  const [view, setView] = useState<"dia" | "semana" | "mes">("dia");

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
            <Button className="gap-2">
              <Plus className="w-4 h-4" />
              Novo Agendamento
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Calendar Mini */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Fevereiro 2026</CardTitle>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="h-7 w-7">
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7">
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
                    className={`text-xs py-1.5 rounded-md transition-colors ${
                      day === 16
                        ? "bg-primary text-primary-foreground font-bold"
                        : day
                        ? "hover:bg-muted text-foreground"
                        : ""
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Day Schedule */}
          <Card className="lg:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Clock className="w-4 h-4 text-info" />
                Horários do Dia
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {todayAppointments.map((apt, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.04 }}
                    className={`flex items-center gap-4 p-3 rounded-lg border transition-colors ${
                      apt.status === "Livre" ? "bg-muted/30 border-dashed" : "hover:bg-muted/50"
                    }`}
                  >
                    <span className="text-sm font-mono font-medium text-muted-foreground w-12">{apt.time}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{apt.patient}</p>
                      {apt.doctor && (
                        <p className="text-xs text-muted-foreground">{apt.doctor} · {apt.type}</p>
                      )}
                    </div>
                    <Badge className={`text-[10px] ${statusColors[apt.status]}`}>
                      {apt.status}
                    </Badge>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
};

export default Agenda;
