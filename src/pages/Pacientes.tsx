import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Search, Phone, Mail, Filter, UserPlus, ChevronRight, Loader2, IdCard, Shield, Stethoscope, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AppLayout } from "@/components/AppLayout";
import { EmptyState } from "@/components/EmptyState";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { NewPatientDialog } from "@/components/NewPatientDialog";
import { maskCPF, maskPhone, onlyDigits } from "@/lib/masks";

const Pacientes = () => {
  const [search, setSearch] = useState("");
  const { clinicId } = useAuth();
  const navigate = useNavigate();

  const { data: patients = [], isLoading, isFetching } = useQuery({
    queryKey: ["patients", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from("patients")
        .select("*")
        .eq("clinic_id", clinicId)
        .order("full_name");
      if (!data) return [];
      const creatorIds = [...new Set(data.map((p) => p.created_by_user_id).filter(Boolean))];
      let creatorsMap: Record<string, string> = {};
      if (creatorIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, full_name")
          .in("user_id", creatorIds);
        if (profiles) {
          creatorsMap = Object.fromEntries(profiles.map((p) => [p.user_id, p.full_name]));
        }
      }
      return data.map((p) => ({ ...p, creator_name: creatorsMap[p.created_by_user_id ?? ""] || null }));
    },
    enabled: !!clinicId,
  });

  const filtered = patients.filter(
    (p: any) =>
      p.full_name.toLowerCase().includes(search.toLowerCase()) ||
      (p.cpf && onlyDigits(p.cpf).includes(onlyDigits(search)))
  );

  const InfoChip = ({ icon: Icon, children }: { icon: any; children: React.ReactNode }) => (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
      <Icon className="w-3.5 h-3.5 flex-shrink-0 text-muted-foreground/70" />
      <span className="truncate">{children}</span>
    </div>
  );

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground tracking-tight">Pacientes</h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              {isLoading ? "Carregando registros..." : `${patients.length} ${patients.length === 1 ? "paciente cadastrado" : "pacientes cadastrados"}`}
              {search && !isLoading && (
                <span className="ml-1">· {filtered.length} {filtered.length === 1 ? "resultado" : "resultados"}</span>
              )}
            </p>
          </div>
          <NewPatientDialog />
        </div>

        <div className="flex gap-3">
          <div className="relative flex-1 max-w-md">
            {isFetching && search ? (
              <Loader2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground animate-spin" />
            ) : (
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            )}
            <Input
              placeholder="Buscar por nome ou CPF..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-9 h-10 transition-shadow focus-visible:ring-2 focus-visible:ring-primary/40"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                aria-label="Limpar busca"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <Button variant="outline" size="icon" className="h-10 w-10">
            <Filter className="w-4 h-4" />
          </Button>
        </div>

        {isLoading ? (
          <div className="grid gap-3">
            {[...Array(4)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-4">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-muted" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-1/3 bg-muted rounded" />
                      <div className="h-2.5 w-1/4 bg-muted/70 rounded" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="p-0">
              <EmptyState
                icon={search ? Search : UserPlus}
                title={search ? "Nenhum paciente encontrado" : "Nenhum paciente cadastrado"}
                description={
                  search
                    ? `Não localizamos resultados para "${search}". Verifique a grafia ou tente buscar pelo CPF.`
                    : "Comece adicionando o primeiro paciente da sua clínica para iniciar atendimentos."
                }
                actionLabel={search ? "Limpar busca" : undefined}
                onAction={search ? () => setSearch("") : undefined}
              />
            </CardContent>
          </Card>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid gap-2.5">
            {filtered.map((patient: any, i: number) => (
              <motion.div
                key={patient.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.03, 0.3) }}
              >
                <Card
                  className="group hover:shadow-md hover:border-primary/40 hover:-translate-y-0.5 transition-all cursor-pointer"
                  onClick={() => navigate(`/pacientes/${patient.id}`)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <div className="w-11 h-11 rounded-full bg-gradient-to-br from-primary/15 to-primary/5 ring-1 ring-primary/10 flex items-center justify-center flex-shrink-0">
                        <span className="text-sm font-semibold text-primary">
                          {patient.full_name.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-semibold text-sm text-foreground truncate">{patient.full_name}</p>
                          {patient.insurance && (
                            <Badge variant="secondary" className="text-[10px] font-medium hidden sm:inline-flex">
                              <Shield className="w-2.5 h-2.5 mr-1" />
                              {patient.insurance}
                            </Badge>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-1">
                          <InfoChip icon={IdCard}>
                            {patient.cpf ? maskCPF(patient.cpf) : <span className="italic opacity-60">CPF não informado</span>}
                          </InfoChip>
                          <InfoChip icon={Phone}>
                            {patient.phone ? maskPhone(patient.phone) : <span className="italic opacity-60">Sem telefone</span>}
                          </InfoChip>
                          <InfoChip icon={Mail}>
                            {patient.email || <span className="italic opacity-60">Sem e-mail</span>}
                          </InfoChip>
                          {patient.creator_name && (
                            <InfoChip icon={Stethoscope}>{patient.creator_name}</InfoChip>
                          )}
                        </div>
                      </div>

                      <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0 group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </AppLayout>
  );
};

export default Pacientes;
