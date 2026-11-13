import { ReactNode, useEffect, useState } from "react";
import { AppSidebar } from "@/components/AppSidebar";
import { NotificationBell } from "@/components/NotificationBell";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { AlertTriangle, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Link } from "react-router-dom";
import { checkPassword, PASSWORD_RULE_TEXT } from "@/lib/password";
import { PasswordStrength } from "@/components/PasswordStrength";

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { user } = useAuth();
  const { isExpired, subscription } = useSubscription();
  const [mustChange, setMustChange] = useState(false);
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [saving, setSaving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from("profiles")
      .select("must_change_password")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => setMustChange(!!data?.must_change_password));
  }, [user?.id]);

  const handleChange = async () => {
    const check = checkPassword(newPwd);
    if (!check.valid) return toast.error(check.error!);
    if (newPwd !== confirmPwd) return toast.error("As senhas não conferem");
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPwd });
    if (error) {
      toast.error(error.message);
    } else {
      // must_change_password is cleared server-side when the password changes
      toast.success("Senha alterada com sucesso");
      setMustChange(false);
      setNewPwd(""); setConfirmPwd("");
    }
    setSaving(false);
  };

  return (
    <div className="flex min-h-screen w-full bg-background">
      <AppSidebar />
      <div className="flex-1 min-w-0 flex flex-col overflow-auto">
        {isExpired && subscription && (
          <div className="bg-destructive/10 border-b border-destructive/30 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="w-4 h-4" />
              <span className="font-medium">Sua assinatura está vencida.</span>
              <span className="text-muted-foreground hidden sm:inline">Algumas ações estão bloqueadas até a renovação.</span>
            </div>
            <Link to="/minha-assinatura">
              <Button size="sm" variant="destructive">Renovar Assinatura</Button>
            </Link>
          </div>
        )}
        <header className="h-14 border-b border-border bg-card flex items-center justify-between md:justify-end px-3 sm:px-6 sticky top-0 z-10">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden h-11 w-11"
            aria-label="Abrir menu"
            onClick={() => setMenuOpen(true)}
          >
            <Menu className="w-6 h-6" />
          </Button>
          <NotificationBell />
        </header>
        <main className="flex-1 min-w-0 overflow-x-hidden overflow-y-auto">
          {children}
        </main>
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="p-0 w-72 max-w-[85vw] bg-sidebar border-sidebar-border md:hidden [&>button]:text-sidebar-foreground [&>button]:opacity-90 [&>button]:h-11 [&>button]:w-11 [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:right-2 [&>button]:top-2">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <AppSidebar mobile onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      <Dialog open={mustChange} onOpenChange={() => { /* blocking */ }}>
        <DialogContent
          className="sm:max-w-sm"
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Defina sua nova senha</DialogTitle>
            <DialogDescription>
              Por segurança, é necessário criar uma senha pessoal para continuar. {PASSWORD_RULE_TEXT}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Nova senha</Label>
              <Input type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} minLength={8} />
              <PasswordStrength value={newPwd} />
            </div>
            <div className="space-y-2">
              <Label>Confirmar senha</Label>
              <Input type="password" value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} minLength={8} />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleChange} disabled={saving} className="w-full">
              {saving ? "Salvando..." : "Salvar nova senha"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
