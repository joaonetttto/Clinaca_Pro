import { useMemo, useState } from "react";
import { ShieldCheck, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

const tableLabels: Record<string, string> = {
  medical_records: "Prontuário",
  financial_records: "Financeiro",
  patients: "Paciente",
};

const actionLabels: Record<string, { label: string; variant: "default" | "secondary" | "outline" }> = {
  insert: { label: "Criação", variant: "default" },
  update: { label: "Alteração", variant: "secondary" },
  view: { label: "Visualização", variant: "outline" },
};

const Auditoria = () => {
  const { clinicId } = useAuth();
  const [search, setSearch] = useState("");
  const [tableFilter, setTableFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["audit-logs", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from("audit_logs")
        .select("*")
        .eq("clinic_id", clinicId)
        .order("created_at", { ascending: false })
        .limit(500);
      if (!data) return [];
      const userIds = [...new Set(data.map((l) => l.user_id).filter(Boolean))] as string[];
      let nameMap: Record<string, string> = {};
      if (userIds.length > 0) {
        const { data: profs } = await supabase.from("profiles").select("user_id, full_name").in("user_id", userIds);
        if (profs) nameMap = Object.fromEntries(profs.map((p) => [p.user_id, p.full_name]));
      }
      return data.map((l) => ({ ...l, user_name: (l.user_id && nameMap[l.user_id]) || "Sistema" }));
    },
    enabled: !!clinicId,
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return logs.filter((l: any) =>
      (tableFilter === "all" || l.table_name === tableFilter) &&
      (actionFilter === "all" || l.action === actionFilter) &&
      (!q || (l.user_name || "").toLowerCase().includes(q))
    );
  }, [logs, search, tableFilter, actionFilter]);

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Log de Auditoria</h1>
          <p className="text-muted-foreground text-sm">Rastreabilidade de acessos e alterações em dados sensíveis</p>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary" />
              Últimos 500 registros
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input placeholder="Buscar por responsável..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
              </div>
              <Select value={tableFilter} onValueChange={setTableFilter}>
                <SelectTrigger className="sm:w-48"><SelectValue placeholder="Módulo" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os módulos</SelectItem>
                  <SelectItem value="medical_records">Prontuário</SelectItem>
                  <SelectItem value="financial_records">Financeiro</SelectItem>
                  <SelectItem value="patients">Pacientes</SelectItem>
                </SelectContent>
              </Select>
              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger className="sm:w-44"><SelectValue placeholder="Ação" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as ações</SelectItem>
                  <SelectItem value="insert">Criação</SelectItem>
                  <SelectItem value="update">Alteração</SelectItem>
                  <SelectItem value="view">Visualização</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {isLoading ? (
              <LoadingSkeleton variant="table" />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={ShieldCheck}
                title="Nenhum registro de auditoria"
                description="Assim que houver criação, alteração ou consulta de dados sensíveis, os registros aparecerão aqui."
              />
            ) : (
              <div className="rounded-lg border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data e hora</TableHead>
                      <TableHead>Responsável</TableHead>
                      <TableHead>Módulo</TableHead>
                      <TableHead>Ação</TableHead>
                      <TableHead>Campos alterados</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((l: any) => {
                      const act = actionLabels[l.action] || { label: l.action, variant: "outline" as const };
                      const fields = l.action === "update" && l.changed_fields ? Object.keys(l.changed_fields).join(", ") : "—";
                      return (
                        <TableRow key={l.id}>
                          <TableCell className="whitespace-nowrap text-sm">
                            {new Date(l.created_at).toLocaleString("pt-BR")}
                          </TableCell>
                          <TableCell className="text-sm">{l.user_name}</TableCell>
                          <TableCell className="text-sm">{tableLabels[l.table_name] || l.table_name}</TableCell>
                          <TableCell><Badge variant={act.variant}>{act.label}</Badge></TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-xs truncate">{fields}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default Auditoria;
