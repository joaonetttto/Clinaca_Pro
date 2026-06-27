import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Search, Phone, Mail, Filter, UserPlus, ChevronRight } from "lucide-react";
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

  const { data: patients = [], isLoading } = useQuery({
    queryKey: ["patients", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from("patients")
        .select("*")
        .eq("clinic_id", clinicId)
        .order("full_name");
      if (!data) return [];
      // Fetch creator names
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

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Pacientes</h1>
            <p className="text-muted-foreground text-sm">
              {patients.length} pacientes cadastrados
            </p>
          </div>
          <NewPatientDialog />
        </div>

        <div className="flex gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome ou CPF..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-10"
            />
          </div>
          <Button variant="outline" size="icon" className="h-10 w-10">
            <Filter className="w-4 h-4" />
          </Button>
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground text-center py-8">Carregando...</p>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="p-0">
              <EmptyState
                icon={search ? Search : UserPlus}
                title={search ? "Nenhum paciente encontrado" : "Nenhum paciente cadastrado"}
                description={
                  search
                    ? "Tente refinar sua busca por outro nome ou CPF."
                    : "Comece adicionando o primeiro paciente da sua clínica para iniciar atendimentos."
                }
              />
            </CardContent>
          </Card>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid gap-3">
            {filtered.map((patient: any, i: number) => (
              <motion.div
                key={patient.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card
                  className="hover:shadow-md hover:border-primary/40 transition-all cursor-pointer"
                  onClick={() => navigate(`/pacientes/${patient.id}`)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <span className="text-sm font-semibold text-primary">
                            {patient.full_name.split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
                          </span>
                        </div>
                        <div>
                          <p className="font-medium text-sm">{patient.full_name}</p>
                          {patient.cpf && (
                            <p className="text-xs text-muted-foreground">CPF: {maskCPF(patient.cpf)}</p>
                          )}
                        </div>
                      </div>

                      <div className="hidden md:flex items-center gap-6">
                        {patient.phone && (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Phone className="w-3 h-3" />
                            {maskPhone(patient.phone)}
                          </div>
                        )}
                        {patient.email && (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Mail className="w-3 h-3" />
                            {patient.email}
                          </div>
                        )}
                        {patient.insurance && (
                          <Badge variant="secondary" className="text-xs">
                            {patient.insurance}
                          </Badge>
                        )}
                        {patient.creator_name && (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <UserPlus className="w-3 h-3" />
                            {patient.creator_name}
                          </div>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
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
