import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

export interface NavItem {
  title: string;
  icon: string;
  path: string;
  roles: AppRole[];
}

// Define which roles can access each route
export const routePermissions: Record<string, AppRole[]> = {
  "/dashboard": ["admin", "medico", "recepcionista"],
  "/pacientes": ["admin", "medico", "recepcionista"],
  "/agenda": ["admin", "medico", "recepcionista"],
  "/prontuario": ["admin", "medico"],
  "/servicos": ["admin"],
  "/financeiro": ["admin"],
  "/relatorios": ["admin"],
  "/configuracoes": ["admin"],
  "/identidade-visual": ["admin"],
  "/usuarios": ["admin"],
  "/minha-assinatura": ["admin"],
  "/notificacoes": ["admin", "medico", "recepcionista"],
  "/auditoria": ["admin"],
  "/admin-saas": ["super_admin"],
};

export function canAccess(role: AppRole | null, path: string): boolean {
  if (!role) return false;
  const allowed = routePermissions[path];
  if (!allowed) return true;
  return allowed.includes(role);
}
