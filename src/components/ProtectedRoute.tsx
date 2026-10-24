import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: AppRole[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { session, role, loading } = useAuth();

  const spinner = (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
    </div>
  );

  if (loading) return spinner;

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles) {
    // Role still loading: render nothing of the page until permission is confirmed
    if (!role) return spinner;
    if (!allowedRoles.includes(role)) {
      return <Navigate to={role === "super_admin" ? "/admin-saas" : "/dashboard"} replace />;
    }
  }

  return <>{children}</>;
}
