import { useState, useEffect } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserPlus, Users, HeartPulse, User, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

interface StaffMember {
  user_id: string;
  full_name: string;
  role: AppRole;
  email?: string;
}

const roleLabels: Record<AppRole, string> = {
  admin: "Administrador",
  medico: "Médico",
  recepcionista: "Recepcionista",
};

const roleIcons: Record<AppRole, typeof ShieldCheck> = {
  admin: ShieldCheck,
  medico: HeartPulse,
  recepcionista: User,
};

const roleBadgeVariant: Record<AppRole, "default" | "secondary" | "outline"> = {
  admin: "default",
  medico: "secondary",
  recepcionista: "outline",
};

const Usuarios = () => {
  const { clinicId } = useAuth();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"medico" | "recepcionista">("medico");

  const fetchStaff = async () => {
    if (!clinicId) return;
    setLoading(true);

    const { data: roles } = await supabase
      .from("user_roles")
      .select("user_id, role")
      .eq("clinic_id", clinicId);

    if (!roles || roles.length === 0) {
      setStaff([]);
      setLoading(false);
      return;
    }

    const userIds = roles.map((r) => r.user_id);

    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, full_name")
      .in("user_id", userIds);

    const merged: StaffMember[] = roles.map((r) => {
      const profile = profiles?.find((p) => p.user_id === r.user_id);
      return {
        user_id: r.user_id,
        full_name: profile?.full_name || "Sem nome",
        role: r.role,
      };
    });

    setStaff(merged);
    setLoading(false);
  };

  useEffect(() => {
    fetchStaff();
  }, [clinicId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke("register-staff", {
        body: { fullName, email, password, role },
      });

      if (error) {
        // Extract message from FunctionsHttpError
        let msg = "Erro ao cadastrar usuário";
        try {
          const body = JSON.parse(error.message);
          if (body?.error) msg = body.error;
        } catch {
          if (error.message) msg = error.message;
        }
        toast.error(msg);
      } else if (data?.error) {
        toast.error(data.error);
      } else {
        toast.success(`${roleLabels[role]} cadastrado com sucesso!`);
        setFullName("");
        setEmail("");
        setPassword("");
        setRole("medico");
        setDialogOpen(false);
        fetchStaff();
      }
    } catch {
      toast.error("Erro de conexão");
    }

    setFormLoading(false);
  };

  const doctorsCount = staff.filter((s) => s.role === "medico").length;
  const receptionistsCount = staff.filter((s) => s.role === "recepcionista").length;

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Usuários</h1>
            <p className="text-muted-foreground text-sm">Gerencie médicos e recepcionistas da clínica</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <UserPlus className="w-4 h-4" />
                Novo Usuário
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Cadastrar Novo Usuário</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-2">
                <div className="space-y-2">
                  <Label htmlFor="staffName">Nome completo</Label>
                  <Input
                    id="staffName"
                    placeholder="Dr. Maria Silva"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="staffEmail">E-mail</Label>
                  <Input
                    id="staffEmail"
                    type="email"
                    placeholder="maria@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="staffPassword">Senha</Label>
                  <div className="relative">
                    <Input
                      id="staffPassword"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Função</Label>
                  <Select value={role} onValueChange={(v) => setRole(v as "medico" | "recepcionista")}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="medico">Médico</SelectItem>
                      <SelectItem value="recepcionista">Recepcionista</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" className="w-full" disabled={formLoading}>
                  {formLoading ? "Cadastrando..." : "Cadastrar"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="p-3 rounded-xl bg-primary/10">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{staff.length}</p>
                <p className="text-sm text-muted-foreground">Total de usuários</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="p-3 rounded-xl bg-primary/10">
                <HeartPulse className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{doctorsCount}</p>
                <p className="text-sm text-muted-foreground">Médicos</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="p-3 rounded-xl bg-primary/10">
                <User className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{receptionistsCount}</p>
                <p className="text-sm text-muted-foreground">Recepcionistas</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Table */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Equipe</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground text-sm py-8 text-center">Carregando...</p>
            ) : staff.length === 0 ? (
              <p className="text-muted-foreground text-sm py-8 text-center">
                Nenhum usuário cadastrado ainda. Clique em "Novo Usuário" para começar.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Função</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staff.map((member) => {
                    const Icon = roleIcons[member.role];
                    return (
                      <TableRow key={member.user_id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                              <Icon className="w-4 h-4 text-primary" />
                            </div>
                            {member.full_name}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={roleBadgeVariant[member.role]}>
                            {roleLabels[member.role]}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default Usuarios;
