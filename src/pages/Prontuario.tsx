import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, ClipboardList, Pill, Paperclip } from "lucide-react";

const records = [
  {
    date: "10/02/2026",
    patient: "Maria Silva",
    doctor: "Dr. Carlos",
    diagnosis: "Hipertensão arterial leve",
    prescription: "Losartana 50mg - 1x ao dia",
    notes: "Paciente relatou dores de cabeça frequentes. PA: 150/95. Solicitados exames laboratoriais.",
  },
  {
    date: "08/02/2026",
    patient: "João Santos",
    doctor: "Dra. Ana",
    diagnosis: "Lombalgia crônica",
    prescription: "Ibuprofeno 600mg - 8/8h por 5 dias. Fisioterapia 2x/semana.",
    notes: "Retorno em 30 dias. Encaminhado para fisioterapia.",
  },
  {
    date: "05/02/2026",
    patient: "Ana Costa",
    doctor: "Dra. Ana",
    diagnosis: "Diabetes tipo 2 - controle",
    prescription: "Metformina 850mg - 2x ao dia. Dieta hipoglicêmica.",
    notes: "Glicemia de jejum: 145mg/dL. HbA1c: 7.2%. Ajustada medicação.",
  },
];

const Prontuario = () => {
  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Prontuário Eletrônico</h1>
          <p className="text-muted-foreground text-sm">Registro completo de atendimentos</p>
        </div>

        <div className="space-y-4">
          {records.map((record, i) => (
            <Card key={i} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" />
                    {record.patient}
                  </CardTitle>
                  <div className="text-xs text-muted-foreground">
                    {record.date} · {record.doctor}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-2">
                  <ClipboardList className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-0.5">Diagnóstico</p>
                    <p className="text-sm">{record.diagnosis}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Pill className="w-4 h-4 text-info mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-0.5">Prescrição</p>
                    <p className="text-sm">{record.prescription}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Paperclip className="w-4 h-4 text-warning mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-0.5">Observações</p>
                    <p className="text-sm">{record.notes}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppLayout>
  );
};

export default Prontuario;
