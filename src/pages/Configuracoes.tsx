import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Settings, Building2, Users, Shield } from "lucide-react";

const Configuracoes = () => {
  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Configurações</h1>
          <p className="text-muted-foreground text-sm">Gerencie as configurações do sistema</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { icon: Building2, title: "Dados da Clínica", desc: "Nome, endereço, CNPJ e informações gerais" },
            { icon: Users, title: "Usuários", desc: "Gerenciar profissionais e recepcionistas" },
            { icon: Shield, title: "Permissões", desc: "Controle de acesso por tipo de usuário" },
            { icon: Settings, title: "Sistema", desc: "Horários de funcionamento, notificações" },
          ].map((item, i) => (
            <Card key={i} className="hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="p-5 flex items-center gap-4">
                <div className="p-3 rounded-xl bg-primary/10">
                  <item.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-sm text-muted-foreground">{item.desc}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppLayout>
  );
};

export default Configuracoes;
