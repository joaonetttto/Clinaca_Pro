import { useState, useEffect, useMemo, useRef } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  UserPlus, Users, HeartPulse, User, ShieldCheck, Eye, EyeOff,
  Search, KeyRound, Power, PowerOff, UserCog, CheckCircle2, XCircle,
} from "lucide-react";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { EmptyState } from "@/components/EmptyState";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { useSubscriptionGuard } from "@/hooks/useSubscriptionGuard";
import { checkPassword, generateTempPassword, PASSWORD_RULE_TEXT } from "@/lib/password";
import { PasswordStrength } from "@/components/PasswordStrength";
import { ListPagination } from "@/components/ListPagination";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

interface StaffMember {
  user_id: string;
  full_name: string;
  email: string;
  role: AppRole;
  is_active: boolean;
  must_change_password: boolean;
  last_sign_in_at: string | null;
  created_at: string | null;
}

const roleLabels: Record<AppRole, string> = {
  admin: "Administrador",
  medico: "Médico",
  recepcionista: "Recepcionista",
  super_admin: "Super Admin",
};
const roleIcons: Record<AppRole, typeof ShieldCheck> = {
  admin: ShieldCheck,
  medico: HeartPulse,
  recepcionista: User,
  super_admin: ShieldCheck,
};
const roleBadgeVariant: Record<AppRole, "default" | "secondary" | "outline"> = {
  admin: "default",
  medico: "secondary",
  recepcionista: "outline",
  super_admin: "default",
};

const PAGE_SIZE = 20;

const Usuarios = () => {
  const { user: currentUser } = useAuth();
  const { guard, canCreate } = useSubscriptionGuard();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({ total: 0, active: 0, inactive: 0, doctors: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");


  // create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"medico" | "recepcionista" | "admin">("medico");
  const [mustChange, setMustChange] = useState(true);

  // detail dialog
  const [selected, setSelected] = useState<StaffMember | null>(null);
  const [pendingDeactivate, setPendingDeactivate] = useState<StaffMember | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState<AppRole>("medico");
  const [savingDetails, setSavingDetails] = useState(false);

  // password reset
  const [resetOpen, setResetOpen] = useState(false);
  const [resetPwd, setResetPwd] = useState("");
  const [resetMustChange, setResetMustChange] = useState(true);
  const [resetting, setResetting] = useState(false);

  const reqIdRef = useRef(0);
  const fetchStaff = async () => {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("manage-staff", {
      body: { action: "list", page, pageSize: PAGE_SIZE, search: debouncedSearch },
    });
    // Ignora respostas antigas que chegam depois de uma busca/página mais recente
    if (reqId !== reqIdRef.current) return;
    if (error) {
      toast.error("Erro ao carregar equipe");
    } else {
      setStaff((data?.staff ?? []) as StaffMember[]);
      setTotal(data?.total ?? 0);
      if (data?.counts) setCounts(data.counts);
    }
    setLoading(false);
  };

  // debounce da busca (paginação no servidor)
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => { fetchStaff(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [page, debouncedSearch]);


  useEffect(() => {
    if (selected) {
      setEditName(selected.full_name);
      setEditRole(selected.role);
    }
  }, [selected]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guard("cadastrar novos usuários")) return;
    if (role === "admin") {
      toast.error("Cadastre como Médico/Recepcionista. Promova depois se necessário.");
      return;
    }
    const pwdCheck = checkPassword(password);
    if (!pwdCheck.valid) {
      toast.error(pwdCheck.error!);
      return;
    }
    setFormLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("register-staff", {
        body: { fullName, email, password, role },
      });
      if (error || data?.error) {
        let msg = data?.error || "Erro ao cadastrar usuário";
        try { const b = JSON.parse(error?.message || ""); if (b?.error) msg = b.error; } catch { /* noop */ }
        toast.error(msg);
      } else {
        // optionally mark must_change_password
        if (mustChange && data?.userId) {
          await supabase.functions.invoke("manage-staff", {
            body: { action: "reset_password", userId: data.userId, password, must_change_password: true },
          });
        }
        toast.success(`${roleLabels[role]} cadastrado com sucesso!`);
        setFullName(""); setEmail(""); setPassword(""); setRole("medico"); setMustChange(true);
        setCreateOpen(false);
        fetchStaff();
      }
    } catch {
      toast.error("Erro de conexão");
    }
    setFormLoading(false);
  };

  const handleSaveDetails = async () => {
    if (!selected) return;
    setSavingDetails(true);
    try {
      if (editName !== selected.full_name) {
        const { error } = await supabase.functions.invoke("manage-staff", {
          body: { action: "update_profile", userId: selected.user_id, full_name: editName },
        });
        if (error) throw error;
      }
      if (editRole !== selected.role) {
        const { error } = await supabase.functions.invoke("manage-staff", {
          body: { action: "update_role", userId: selected.user_id, role: editRole },
        });
        if (error) throw error;
      }
      toast.success("Usuário atualizado");
      setSelected(null);
      fetchStaff();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar");
    }
    setSavingDetails(false);
  };

  const requestToggleActive = (member: StaffMember) => {
    if (member.is_active) {
      setPendingDeactivate(member);
    } else {
      handleToggleActive(member);
    }
  };

  const handleToggleActive = async (member: StaffMember) => {
    const { error } = await supabase.functions.invoke("manage-staff", {
      body: { action: "toggle_active", userId: member.user_id, is_active: !member.is_active },
    });
    if (error) {
      toast.error("Erro ao atualizar status");
    } else {
      toast.success(member.is_active ? "Usuário desativado" : "Usuário ativado");
      if (selected?.user_id === member.user_id) {
        setSelected({ ...member, is_active: !member.is_active });
      }
      fetchStaff();
    }
  };

  const handleResetPassword = async () => {
    if (!selected) return;
    const pwdCheck = checkPassword(resetPwd);
    if (!pwdCheck.valid) {
      toast.error(pwdCheck.error!);
      return;
    }
    setResetting(true);
    const { error } = await supabase.functions.invoke("manage-staff", {
      body: {
        action: "reset_password",
        userId: selected.user_id,
        password: resetPwd,
        must_change_password: resetMustChange,
      },
    });
    if (error) {
      toast.error("Erro ao redefinir senha");
    } else {
      toast.success("Senha redefinida com sucesso");
      setResetPwd(""); setResetOpen(false);
      fetchStaff();
    }
    setResetting(false);
  };

  // Lista já vem filtrada e paginada do servidor
  const filtered = staff;

  const activeCount = counts.active;
  const inactiveCount = counts.inactive;
  const doctorsCount = counts.doctors;

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Usuários</h1>
            <p className="text-muted-foreground text-sm">Gerencie a equipe da clínica</p>
          </div>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2" disabled={!canCreate} title={!canCreate ? "Assinatura vencida — renove para cadastrar" : ""}><UserPlus className="w-4 h-4" />Novo Usuário</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader><DialogTitle>Cadastrar Novo Usuário</DialogTitle></DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4 mt-2">
                <div className="space-y-2">
                  <Label htmlFor="staffName">Nome completo</Label>
                  <Input id="staffName" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="staffEmail">E-mail</Label>
                  <Input id="staffEmail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="staffPassword">Senha provisória</Label>
                    <button
                      type="button"
                      onClick={() => { setPassword(generateTempPassword()); setShowPassword(true); }}
                      className="text-xs text-primary hover:underline font-medium"
                    >
                      Gerar senha
                    </button>
                  </div>
                  <div className="relative">
                    <Input
                      id="staffPassword" type={showPassword ? "text" : "password"} value={password}
                      onChange={(e) => setPassword(e.target.value)} required minLength={8} className="pr-10"
                      placeholder={PASSWORD_RULE_TEXT}
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <PasswordStrength value={password} />
                </div>
                <div className="space-y-2">
                  <Label>Função</Label>
                  <Select value={role} onValueChange={(v) => setRole(v as typeof role)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="medico">Médico</SelectItem>
                      <SelectItem value="recepcionista">Recepcionista</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between rounded-md border p-3">
                  <div className="space-y-0.5">
                    <Label className="text-sm">Exigir troca no primeiro acesso</Label>
                    <p className="text-xs text-muted-foreground">Usuário precisará criar nova senha ao entrar</p>
                  </div>
                  <Switch checked={mustChange} onCheckedChange={setMustChange} />
                </div>
                <Button type="submit" className="w-full" disabled={formLoading}>
                  {formLoading ? "Cadastrando..." : "Cadastrar"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="p-3 rounded-xl bg-primary/10"><Users className="w-5 h-5 text-primary" /></div>
              <div><p className="text-2xl font-bold">{counts.total}</p>
                <p className="text-sm text-muted-foreground">Total</p></div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="p-3 rounded-xl bg-emerald-500/10"><CheckCircle2 className="w-5 h-5 text-emerald-600" /></div>
              <div><p className="text-2xl font-bold">{activeCount}</p>
                <p className="text-sm text-muted-foreground">Ativos</p></div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="p-3 rounded-xl bg-muted"><XCircle className="w-5 h-5 text-muted-foreground" /></div>
              <div><p className="text-2xl font-bold">{inactiveCount}</p>
                <p className="text-sm text-muted-foreground">Inativos</p></div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="p-3 rounded-xl bg-primary/10"><HeartPulse className="w-5 h-5 text-primary" /></div>
              <div><p className="text-2xl font-bold">{doctorsCount}</p>
                <p className="text-sm text-muted-foreground">Médicos</p></div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <CardTitle className="text-lg">Equipe</CardTitle>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome ou e-mail"
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <LoadingSkeleton variant="table" rows={5} columns={5} />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={search ? Search : UserPlus}
                title={search ? "Nenhum usuário encontrado" : "Nenhum usuário cadastrado"}
                description={
                  search
                    ? `Não localizamos usuários para "${search}". Tente outro nome ou e-mail.`
                    : "Convide profissionais e recepcionistas para colaborar na clínica."
                }
                actionLabel={search ? "Limpar busca" : undefined}
                onAction={search ? () => setSearch("") : undefined}
                compact
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>E-mail</TableHead>
                    <TableHead>Função</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((member) => {
                    const Icon = roleIcons[member.role];
                    return (
                      <TableRow
                        key={member.user_id}
                        className="cursor-pointer"
                        onClick={() => setSelected(member)}
                      >
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                              <Icon className="w-4 h-4 text-primary" />
                            </div>
                            {member.full_name}
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{member.email || "—"}</TableCell>
                        <TableCell>
                          <Badge variant={roleBadgeVariant[member.role]}>{roleLabels[member.role]}</Badge>
                        </TableCell>
                        <TableCell>
                          {member.is_active ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 border-transparent">
                              Ativo
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-muted-foreground">Inativo</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={member.user_id === currentUser?.id}
                            onClick={() => requestToggleActive(member)}
                            title={member.is_active ? "Desativar" : "Ativar"}
                          >
                            {member.is_active ? <PowerOff className="w-4 h-4" /> : <Power className="w-4 h-4" />}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setSelected(member)}>
                            <UserCog className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
            <ListPagination
              page={page}
              pageSize={PAGE_SIZE}
              total={total}
              onPageChange={setPage}
              itemLabel="usuários"
              className="px-4 pb-4"
            />
          </CardContent>
        </Card>
      </div>

      {/* Details dialog */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Detalhes do Usuário</DialogTitle>
            <DialogDescription>{selected?.email}</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nome completo</Label>
                <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Função</Label>
                <Select value={editRole} onValueChange={(v) => setEditRole(v as AppRole)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Administrador</SelectItem>
                    <SelectItem value="medico">Médico</SelectItem>
                    <SelectItem value="recepcionista">Recepcionista</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">Status</p>
                  <p className="font-medium">{selected.is_active ? "Ativo" : "Inativo"}</p>
                </div>
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">Último acesso</p>
                  <p className="font-medium">
                    {selected.last_sign_in_at
                      ? new Date(selected.last_sign_in_at).toLocaleDateString("pt-BR")
                      : "Nunca"}
                  </p>
                </div>
              </div>

              {selected.must_change_password && (
                <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
                  Usuário precisa trocar a senha no próximo acesso
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setResetOpen(true)} className="gap-2">
                  <KeyRound className="w-4 h-4" />Redefinir senha
                </Button>
                <Button
                  variant="outline" size="sm"
                  disabled={selected.user_id === currentUser?.id}
                  onClick={() => requestToggleActive(selected)}
                  className="gap-2"
                >
                  {selected.is_active
                    ? (<><PowerOff className="w-4 h-4" />Desativar</>)
                    : (<><Power className="w-4 h-4" />Ativar</>)}
                </Button>
              </div>

              <DialogFooter>
                <Button variant="ghost" onClick={() => setSelected(null)}>Cancelar</Button>
                <Button onClick={handleSaveDetails} disabled={savingDetails}>
                  {savingDetails ? "Salvando..." : "Salvar alterações"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reset password dialog */}
      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Redefinir senha</DialogTitle>
            <DialogDescription>
              Defina uma senha provisória para {selected?.full_name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Nova senha</Label>
                <button
                  type="button"
                  onClick={() => setResetPwd(generateTempPassword())}
                  className="text-xs text-primary hover:underline font-medium"
                >
                  Gerar senha
                </button>
              </div>
              <Input
                type="text" minLength={8} value={resetPwd}
                onChange={(e) => setResetPwd(e.target.value)}
                placeholder={PASSWORD_RULE_TEXT}
              />
              <PasswordStrength value={resetPwd} />
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <Label className="text-sm">Exigir troca no próximo acesso</Label>
              <Switch checked={resetMustChange} onCheckedChange={setResetMustChange} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setResetOpen(false)}>Cancelar</Button>
            <Button onClick={handleResetPassword} disabled={resetting}>
              {resetting ? "Salvando..." : "Redefinir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!pendingDeactivate}
        onOpenChange={(o) => !o && setPendingDeactivate(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desativar usuário?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDeactivate?.full_name || "Este usuário"} perderá o acesso ao sistema
              imediatamente e não poderá mais fazer login. Os dados e registros criados por ele
              permanecem no histórico da clínica. Você pode reativar o acesso depois.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (pendingDeactivate) handleToggleActive(pendingDeactivate);
                setPendingDeactivate(null);
              }}
            >
              Desativar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
};

export default Usuarios;
