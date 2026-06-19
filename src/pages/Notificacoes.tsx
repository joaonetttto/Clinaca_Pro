import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Bell,
  CalendarClock,
  CalendarX,
  Clock,
  DollarSign,
  AlertCircle,
  Info,
  Check,
  CheckCheck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const typeIcons: Record<string, any> = {
  appointment: CalendarClock,
  financial: DollarSign,
  alert: AlertCircle,
  info: Info,
};

const typeLabels: Record<string, string> = {
  appointment: "Agendamento",
  financial: "Financeiro",
  alert: "Alerta",
  info: "Informativo",
};

const typeBadge: Record<string, string> = {
  appointment: "bg-blue-100 text-blue-700",
  financial: "bg-emerald-100 text-emerald-700",
  alert: "bg-red-100 text-red-700",
  info: "bg-slate-100 text-slate-700",
};

function fmtDateTime(d: string) {
  return new Date(d).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Notificacoes() {
  const { user, clinicId } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [readFilter, setReadFilter] = useState<string>("all");

  const { data: notifications = [] } = useQuery({
    queryKey: ["all-notifications", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(200);
      return data ?? [];
    },
    enabled: !!user,
    refetchInterval: 30000,
  });

  // Realtime
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`notif-page-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        () => queryClient.invalidateQueries({ queryKey: ["all-notifications"] })
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user, queryClient]);

  // Panel data
  const today = new Date().toISOString().split("T")[0];
  const in7 = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];

  const { data: panel } = useQuery({
    queryKey: ["notif-panel", clinicId, today],
    queryFn: async () => {
      if (!clinicId) return null;
      const [todayAppt, upcoming, cancelled, pendingPay] = await Promise.all([
        supabase
          .from("appointments")
          .select("id, appointment_time, patients(full_name)")
          .eq("clinic_id", clinicId)
          .eq("appointment_date", today)
          .neq("status", "cancelado")
          .order("appointment_time"),
        supabase
          .from("appointments")
          .select("id, appointment_date, appointment_time, patients(full_name)")
          .eq("clinic_id", clinicId)
          .gt("appointment_date", today)
          .lte("appointment_date", in7)
          .neq("status", "cancelado")
          .order("appointment_date")
          .limit(10),
        supabase
          .from("appointments")
          .select("id, appointment_date, patients(full_name)")
          .eq("clinic_id", clinicId)
          .eq("status", "cancelado")
          .gte("appointment_date", new Date(Date.now() - 7 * 86400000).toISOString().split("T")[0])
          .order("appointment_date", { ascending: false })
          .limit(10),
        supabase
          .from("financial_records")
          .select("id, amount, description, record_date, patients(full_name)")
          .eq("clinic_id", clinicId)
          .eq("type", "receita")
          .eq("payment_status", "pendente")
          .order("record_date")
          .limit(10),
      ]);
      return {
        todayAppt: todayAppt.data ?? [],
        upcoming: upcoming.data ?? [],
        cancelled: cancelled.data ?? [],
        pendingPay: pendingPay.data ?? [],
      };
    },
    enabled: !!clinicId,
  });

  const systemAlerts = notifications.filter((n: any) => n.type === "alert");

  const filtered = useMemo(() => {
    return notifications.filter((n: any) => {
      if (typeFilter !== "all" && n.type !== typeFilter) return false;
      if (readFilter === "unread" && n.is_read) return false;
      if (readFilter === "read" && !n.is_read) return false;
      if (search) {
        const q = search.toLowerCase();
        if (
          !n.title.toLowerCase().includes(q) &&
          !(n.message || "").toLowerCase().includes(q)
        )
          return false;
      }
      return true;
    });
  }, [notifications, typeFilter, readFilter, search]);

  const unread = notifications.filter((n: any) => !n.is_read).length;

  const markRead = async (id: string) => {
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    queryClient.invalidateQueries({ queryKey: ["all-notifications"] });
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const markAllRead = async () => {
    if (!user) return;
    const ids = notifications.filter((n: any) => !n.is_read).map((n: any) => n.id);
    if (!ids.length) return;
    await supabase.from("notifications").update({ is_read: true }).in("id", ids);
    queryClient.invalidateQueries({ queryKey: ["all-notifications"] });
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
    toast.success("Todas marcadas como lidas");
  };

  return (
    <AppLayout>
      <div className="p-6 md:p-8 max-w-6xl mx-auto space-y-6">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Bell className="w-6 h-6 text-primary" />
              Notificações
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Acompanhe alertas, lembretes e atualizações da clínica.
            </p>
          </div>
          {unread > 0 && (
            <Button variant="outline" onClick={markAllRead} className="gap-2">
              <CheckCheck className="w-4 h-4" />
              Marcar todas como lidas
            </Button>
          )}
        </div>

        {/* Panel */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <PanelCard
            icon={CalendarClock}
            label="Consultas hoje"
            value={panel?.todayAppt.length ?? 0}
            color="text-blue-600 bg-blue-50"
            onClick={() => navigate("/agenda")}
          />
          <PanelCard
            icon={Clock}
            label="Próximas (7 dias)"
            value={panel?.upcoming.length ?? 0}
            color="text-indigo-600 bg-indigo-50"
            onClick={() => navigate("/agenda")}
          />
          <PanelCard
            icon={CalendarX}
            label="Canceladas"
            value={panel?.cancelled.length ?? 0}
            color="text-rose-600 bg-rose-50"
            onClick={() => navigate("/agenda")}
          />
          <PanelCard
            icon={DollarSign}
            label="Pagamentos pendentes"
            value={panel?.pendingPay.length ?? 0}
            color="text-emerald-600 bg-emerald-50"
            onClick={() => navigate("/financeiro")}
          />
          <PanelCard
            icon={AlertCircle}
            label="Alertas do sistema"
            value={systemAlerts.length}
            color="text-amber-600 bg-amber-50"
          />
        </div>

        {/* Center */}
        <Card>
          <CardHeader className="border-b">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <CardTitle className="text-base">Central de notificações</CardTitle>
              <div className="flex items-center gap-2 flex-wrap">
                <Input
                  placeholder="Buscar..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-48 h-9"
                />
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="w-40 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os tipos</SelectItem>
                    <SelectItem value="appointment">Agendamento</SelectItem>
                    <SelectItem value="financial">Financeiro</SelectItem>
                    <SelectItem value="alert">Alerta</SelectItem>
                    <SelectItem value="info">Informativo</SelectItem>
                  </SelectContent>
                </Select>
                <Tabs value={readFilter} onValueChange={setReadFilter}>
                  <TabsList className="h-9">
                    <TabsTrigger value="all">Todas</TabsTrigger>
                    <TabsTrigger value="unread">
                      Não lidas {unread > 0 && <Badge className="ml-1.5 h-4 px-1.5 text-[10px]">{unread}</Badge>}
                    </TabsTrigger>
                    <TabsTrigger value="read">Lidas</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {filtered.length === 0 ? (
              <div className="py-16 text-center text-sm text-muted-foreground">
                <Bell className="w-10 h-10 mx-auto mb-2 opacity-30" />
                Nenhuma notificação encontrada.
              </div>
            ) : (
              <div className="divide-y">
                {filtered.map((n: any) => {
                  const Icon = typeIcons[n.type] || Info;
                  return (
                    <div
                      key={n.id}
                      className={`p-4 flex gap-3 items-start hover:bg-muted/30 transition-colors ${
                        !n.is_read ? "bg-primary/5" : ""
                      }`}
                    >
                      <div className={`p-2 rounded-lg ${typeBadge[n.type] || typeBadge.info}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className={`text-sm ${!n.is_read ? "font-semibold" : "font-medium"}`}>
                            {n.title}
                          </p>
                          <Badge variant="outline" className="text-[10px] h-5">
                            {typeLabels[n.type] || n.type}
                          </Badge>
                          {!n.is_read && (
                            <span className="w-2 h-2 rounded-full bg-primary" />
                          )}
                        </div>
                        {n.message && (
                          <p className="text-sm text-muted-foreground mt-0.5">{n.message}</p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">
                          {fmtDateTime(n.created_at)}
                        </p>
                      </div>
                      <div className="flex flex-col gap-1">
                        {n.link && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs"
                            onClick={() => {
                              if (!n.is_read) markRead(n.id);
                              navigate(n.link);
                            }}
                          >
                            Abrir
                          </Button>
                        )}
                        {!n.is_read && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs gap-1"
                            onClick={() => markRead(n.id)}
                          >
                            <Check className="w-3 h-3" /> Lida
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}

function PanelCard({
  icon: Icon,
  label,
  value,
  color,
  onClick,
}: {
  icon: any;
  label: string;
  value: number;
  color: string;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="text-left p-4 rounded-lg border bg-card hover:shadow-md hover:border-primary/40 transition-all disabled:cursor-default"
      disabled={!onClick}
    >
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="mt-3">
        <div className="text-2xl font-bold">{value}</div>
        <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
      </div>
    </button>
  );
}
