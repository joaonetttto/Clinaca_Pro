import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  FileText,
  DollarSign,
  BarChart3,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Stethoscope,
  UserCog,
  Briefcase,
  Palette,
  CreditCard,
  Building2,
  Bell,
  ShieldCheck,
} from "lucide-react";
import { useBranding } from "@/contexts/BrandingContext";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { canAccess } from "@/lib/permissions";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";

const navItems = [
  { title: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
  { title: "Pacientes", icon: Users, path: "/pacientes" },
  { title: "Agenda", icon: CalendarDays, path: "/agenda" },
  { title: "Prontuário", icon: FileText, path: "/prontuario" },
  { title: "Serviços", icon: Briefcase, path: "/servicos" },
  { title: "Financeiro", icon: DollarSign, path: "/financeiro" },
  { title: "Relatórios", icon: BarChart3, path: "/relatorios" },
  { title: "Notificações", icon: Bell, path: "/notificacoes" },
  { title: "Usuários", icon: UserCog, path: "/usuarios" },
  { title: "Log de Auditoria", icon: ShieldCheck, path: "/auditoria" },
  { title: "Identidade Visual", icon: Palette, path: "/identidade-visual" },
  { title: "Minha Assinatura", icon: CreditCard, path: "/minha-assinatura" },
  { title: "Configurações", icon: Settings, path: "/configuracoes" },
  { title: "Admin SaaS", icon: Building2, path: "/admin-saas" },
];

const roleLabels: Record<string, string> = {
  admin: "Administrador",
  medico: "Médico",
  recepcionista: "Recepcionista",
  super_admin: "Super Admin",
};

export function AppSidebar({ mobile = false, onNavigate }: { mobile?: boolean; onNavigate?: () => void } = {}) {
  const [collapsedState, setCollapsed] = useState(false);
  const collapsed = mobile ? false : collapsedState;
  const location = useLocation();
  const { role, user, clinicName, signOut } = useAuth();
  const { branding } = useBranding();
  const navigate = useNavigate();

  const filteredItems = navItems.filter((item) => canAccess(role, item.path));

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  return (
    <aside
      className={cn(
        "bg-sidebar text-sidebar-foreground flex flex-col transition-all duration-300",
        mobile ? "h-full w-full" : "h-screen sticky top-0 hidden md:flex",
        collapsed ? "w-[72px]" : mobile ? "" : "w-64"
      )}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 h-16 border-b border-sidebar-border">
        {branding.logo_url ? (
          <img src={branding.logo_url} alt="Logo" className="w-9 h-9 rounded-lg object-contain flex-shrink-0" />
        ) : (
          <div className="w-9 h-9 rounded-lg bg-sidebar-primary/20 flex items-center justify-center flex-shrink-0">
            <Stethoscope className="w-5 h-5 text-sidebar-primary" />
          </div>
        )}
        {!collapsed && (
          <div className="overflow-hidden">
            <h1 className="text-lg font-bold text-sidebar-primary tracking-tight">ClinicaPro</h1>
            <p className="text-[10px] text-sidebar-foreground/60 -mt-0.5 truncate">{clinicName || "Gestão de Clínicas"}</p>
          </div>
        )}
      </div>

      {/* Role badge */}
      {!collapsed && role && (
        <div className="px-4 py-2 border-b border-sidebar-border">
          <p className="text-[10px] text-sidebar-foreground/50 truncate">{user?.email}</p>
          <Badge variant="secondary" className="mt-1 text-[10px] bg-sidebar-accent/30 text-sidebar-foreground">
            {roleLabels[role] || role}
          </Badge>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
        {filteredItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onNavigate}
              className={cn(
                cn("flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all", mobile && "min-h-11"),
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {!collapsed && <span>{item.title}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-2 border-t border-sidebar-border space-y-1">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent/50 w-full transition-all"
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          {!collapsed && <span>Sair</span>}
        </button>
        {!mobile && <Button
          variant="ghost"
          size="sm"
          onClick={() => setCollapsed(!collapsed)}
          className="w-full justify-center text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent/30"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </Button>}
      </div>
    </aside>
  );
}
