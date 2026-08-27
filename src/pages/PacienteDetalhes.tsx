import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft, Phone, Mail, MapPin, Calendar, CreditCard, AlertTriangle,
  FileText, Pencil, Trash2, Stethoscope, Pill, ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AppLayout } from "@/components/AppLayout";
import { EditPatientDialog } from "@/components/EditPatientDialog";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { maskCPF, maskPhone } from "@/lib/masks";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";

const statusColors: Record<string, string> = {
  agendado: "bg-blue-100 text-blue-700",
  confirmado: "bg-green-100 text-green-700",
  realizado: "bg-emerald-100 text-emerald-700",
  cancelado: "bg-red-100 text-red-700",
  faltou: "bg-amber-100 text-amber-700",
};

const PacienteDetalhes = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { clinicId, role } = useAuth();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = role === "admin";
  const canViewMedical = role === "admin" || role === "medico";

  const { data: patient, isLoading } = useQuery({
    queryKey: ["patient", id, clinicId],
    queryFn: async () => {
      if (!id || !clinicId) return null;
      const { data } = await supabase.from("patients").select("*").eq("id", id).eq("clinic_id", clinicId!).maybeSingle();
      return data;
    },
    enabled: !!id && !!clinicId,
  });

  const { data: appointments = [] } = useQuery({
    queryKey: ["patient-appointments", id],
    queryFn: async () => {
      if (!id) return [];
      const { data } = await supabase
        .from("appointments")
        .select("*, services(name)")
        .eq("patient_id", id)
        .order("appointment_date", { ascending: false })
        .order("appointment_time", { ascending: false });
      return data ?? [];
    },
    enabled: !!id,
  });

  const { data: medicalRecords = [] } = useQuery({
    queryKey: ["patient-medical-records", id],
    queryFn: async () => {
      if (!id) return [];
      const { data } = await supabase
        .from("medical_records")
        .select("*, services(name)")
        .eq("patient_id", id)
        .order("record_date", { ascending: false });
      return data ?? [];
    },
    enabled: !!id && canViewMedical,
  });

  const handleDelete = async () => {
    if (!patient?.id) return;
    setDeleting(true);
    const { error } = await supabase.from("patients").delete().eq("id", patient.id).eq("clinic_id", clinicId!);
    setDeleting(false);
    if (error) {
      toast({ title: "Erro ao excluir paciente", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Paciente excluído com sucesso" });
    queryClient.invalidateQueries({ queryKey: ["patients"] });
    navigate("/pacientes");
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="p-6 lg:p-8">
          <LoadingSkeleton variant="detail" rows={5} />
        </div>
      </AppLayout>
    );
  }

  if (!patient) {
    return (
      <AppLayout>
        <div className="p-6 lg:p-8 space-y-4">
          <Button variant="ghost" size="sm" onClick={() => navigate("/pacientes")} className="gap-2">
            <ArrowLeft className="w-4 h-4" /> Voltar
          </Button>
          <p className="text-sm text-muted-foreground">Paciente não encontrado.</p>
        </div>
      </AppLayout>
    );
  }

  const initials = patient.full_name
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const age = patient.birth_date
    ? Math.floor((Date.now() - new Date(patient.birth_date).getTime()) / (365.25 * 24 * 3600 * 1000))
    : null;

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate("/pacientes")} className="gap-2">
            <ArrowLeft className="w-4 h-4" /> Voltar
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)} className="gap-2">
              <Pencil className="w-4 h-4" /> Editar
            </Button>
            {isAdmin && (
              <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)} className="gap-2">
                <Trash2 className="w-4 h-4" /> Excluir
              </Button>
            )}
          </div>
        </div>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <Card>
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row gap-4 sm:items-center">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-xl font-semibold text-primary">{initials}</span>
                </div>
                <div className="flex-1">
                  <h1 className="text-2xl font-bold text-foreground">{patient.full_name}</h1>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-sm text-muted-foreground">
                    {patient.cpf && <span>CPF: {maskCPF(patient.cpf)}</span>}
                    {age !== null && <span>{age} anos</span>}
                    {patient.insurance && <Badge variant="secondary">{patient.insurance}</Badge>}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <Tabs defaultValue="info" className="w-full">
          <TabsList>
            <TabsTrigger value="info">Informações</TabsTrigger>
            <TabsTrigger value="appointments">
              Consultas {appointments.length > 0 && `(${appointments.length})`}
            </TabsTrigger>
            {canViewMedical && (
              <TabsTrigger value="medical">
                Prontuário {medicalRecords.length > 0 && `(${medicalRecords.length})`}
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="info" className="space-y-4 mt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Contato</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <InfoRow icon={Phone} label="Telefone" value={patient.phone ? maskPhone(patient.phone) : null} />
                  <InfoRow icon={Mail} label="E-mail" value={patient.email} />
                  <InfoRow icon={MapPin} label="Endereço" value={patient.address} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Dados Pessoais</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <InfoRow
                    icon={Calendar}
                    label="Nascimento"
                    value={patient.birth_date ? new Date(patient.birth_date).toLocaleDateString("pt-BR") : null}
                  />
                  <InfoRow icon={CreditCard} label="Convênio" value={patient.insurance} />
                </CardContent>
              </Card>
              <Card className="md:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" /> Alergias
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {patient.allergies || "Nenhuma alergia registrada."}
                  </p>
                </CardContent>
              </Card>
              <Card className="md:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="w-4 h-4" /> Observações
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {patient.notes || "Sem observações."}
                  </p>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="appointments" className="space-y-3 mt-4">
            {appointments.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                Nenhuma consulta registrada.
              </p>
            ) : (
              appointments.map((apt: any) => (
                <Card key={apt.id}>
                  <CardContent className="p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <Stethoscope className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">
                          {apt.services?.name || "Consulta"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(apt.appointment_date).toLocaleDateString("pt-BR")} às {apt.appointment_time?.slice(0, 5)}
                        </p>
                        {apt.notes && <p className="text-xs text-muted-foreground mt-1">{apt.notes}</p>}
                      </div>
                    </div>
                    <Badge className={statusColors[apt.status] || ""} variant="secondary">
                      {apt.status}
                    </Badge>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          {canViewMedical && (
            <TabsContent value="medical" className="space-y-3 mt-4">
              {medicalRecords.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Nenhum registro no prontuário.
                </p>
              ) : (
                medicalRecords.map((rec: any) => (
                  <Card key={rec.id}>
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <ClipboardList className="w-4 h-4 text-primary" />
                          <p className="font-medium text-sm">
                            {rec.services?.name || "Atendimento"}
                          </p>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {new Date(rec.record_date).toLocaleDateString("pt-BR")}
                        </span>
                      </div>
                      {rec.diagnosis && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase">Diagnóstico</p>
                          <p className="text-sm whitespace-pre-wrap">{rec.diagnosis}</p>
                        </div>
                      )}
                      {rec.prescription && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase flex items-center gap-1">
                            <Pill className="w-3 h-3" /> Receita
                          </p>
                          <p className="text-sm whitespace-pre-wrap">{rec.prescription}</p>
                        </div>
                      )}
                      {rec.notes && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase">Observações</p>
                          <p className="text-sm whitespace-pre-wrap">{rec.notes}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>
          )}
        </Tabs>
      </div>

      <EditPatientDialog patient={patient} open={editOpen} onOpenChange={setEditOpen} />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir paciente?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. Todos os dados de <strong>{patient.full_name}</strong> serão removidos permanentemente. Consultas e registros vinculados podem ser afetados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
};

function InfoRow({ icon: Icon, label, value }: { icon: any; label: string; value: string | null }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm">{value || "—"}</p>
      </div>
    </div>
  );
}

export default PacienteDetalhes;
