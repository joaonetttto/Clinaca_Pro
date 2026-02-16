import { useState } from "react";
import { motion } from "framer-motion";
import { Search, Plus, Phone, Mail, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AppLayout } from "@/components/AppLayout";

const mockPatients = [
  { id: 1, name: "Maria Silva", cpf: "123.456.789-00", phone: "(11) 98765-4321", email: "maria@email.com", convenio: "Unimed", lastVisit: "10/02/2026" },
  { id: 2, name: "João Santos", cpf: "987.654.321-00", phone: "(11) 91234-5678", email: "joao@email.com", convenio: "Bradesco Saúde", lastVisit: "08/02/2026" },
  { id: 3, name: "Ana Costa", cpf: "456.789.123-00", phone: "(11) 94567-8901", email: "ana@email.com", convenio: "Particular", lastVisit: "05/02/2026" },
  { id: 4, name: "Pedro Lima", cpf: "321.654.987-00", phone: "(11) 97890-1234", email: "pedro@email.com", convenio: "SulAmérica", lastVisit: "01/02/2026" },
  { id: 5, name: "Carla Mendes", cpf: "654.321.987-00", phone: "(11) 93456-7890", email: "carla@email.com", convenio: "Amil", lastVisit: "28/01/2026" },
  { id: 6, name: "Roberto Alves", cpf: "789.123.456-00", phone: "(11) 92345-6789", email: "roberto@email.com", convenio: "Particular", lastVisit: "25/01/2026" },
];

const Pacientes = () => {
  const [search, setSearch] = useState("");

  const filtered = mockPatients.filter(
    (p) => p.name.toLowerCase().includes(search.toLowerCase()) || p.cpf.includes(search)
  );

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Pacientes</h1>
            <p className="text-muted-foreground text-sm">{mockPatients.length} pacientes cadastrados</p>
          </div>
          <Button className="gap-2">
            <Plus className="w-4 h-4" />
            Novo Paciente
          </Button>
        </div>

        {/* Search */}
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

        {/* Patient List */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="grid gap-3"
        >
          {filtered.map((patient, i) => (
            <motion.div
              key={patient.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Card className="hover:shadow-md transition-shadow cursor-pointer">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <span className="text-sm font-semibold text-primary">
                          {patient.name.split(" ").map((n) => n[0]).join("")}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium text-sm">{patient.name}</p>
                        <p className="text-xs text-muted-foreground">CPF: {patient.cpf}</p>
                      </div>
                    </div>

                    <div className="hidden md:flex items-center gap-6">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Phone className="w-3 h-3" />
                        {patient.phone}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Mail className="w-3 h-3" />
                        {patient.email}
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        {patient.convenio}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Última visita: {patient.lastVisit}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </AppLayout>
  );
};

export default Pacientes;
