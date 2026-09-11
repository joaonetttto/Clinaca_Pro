import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { BrandingProvider } from "@/contexts/BrandingContext";
import { SubscriptionProvider } from "@/contexts/SubscriptionContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { IdleTimeoutGuard } from "@/components/IdleTimeoutGuard";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Pacientes from "./pages/Pacientes";
import PacienteDetalhes from "./pages/PacienteDetalhes";
import Agenda from "./pages/Agenda";
import Prontuario from "./pages/Prontuario";
import Financeiro from "./pages/Financeiro";
import Relatorios from "./pages/Relatorios";
import Configuracoes from "./pages/Configuracoes";
import Usuarios from "./pages/Usuarios";
import Servicos from "./pages/Servicos";
import IdentidadeVisual from "./pages/IdentidadeVisual";
import MinhaAssinatura from "./pages/MinhaAssinatura";
import Notificacoes from "./pages/Notificacoes";
import AdminSaaS from "./pages/AdminSaaS";
import Auditoria from "./pages/Auditoria";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <BrandingProvider>
            <SubscriptionProvider>
              <IdleTimeoutGuard />
              <Routes>
                <Route path="/" element={<Navigate to="/login" replace />} />
                <Route path="/login" element={<Login />} />
                <Route path="/dashboard" element={<ProtectedRoute allowedRoles={["admin", "medico", "recepcionista"]}><Dashboard /></ProtectedRoute>} />
                <Route path="/pacientes" element={<ProtectedRoute allowedRoles={["admin", "medico", "recepcionista"]}><Pacientes /></ProtectedRoute>} />
                <Route path="/pacientes/:id" element={<ProtectedRoute allowedRoles={["admin", "medico", "recepcionista"]}><PacienteDetalhes /></ProtectedRoute>} />
                <Route path="/agenda" element={<ProtectedRoute allowedRoles={["admin", "medico", "recepcionista"]}><Agenda /></ProtectedRoute>} />
                <Route path="/prontuario" element={<ProtectedRoute allowedRoles={["admin", "medico"]}><Prontuario /></ProtectedRoute>} />
                <Route path="/financeiro" element={<ProtectedRoute allowedRoles={["admin"]}><Financeiro /></ProtectedRoute>} />
                <Route path="/servicos" element={<ProtectedRoute allowedRoles={["admin"]}><Servicos /></ProtectedRoute>} />
                <Route path="/relatorios" element={<ProtectedRoute allowedRoles={["admin"]}><Relatorios /></ProtectedRoute>} />
                <Route path="/configuracoes" element={<ProtectedRoute allowedRoles={["admin"]}><Configuracoes /></ProtectedRoute>} />
                <Route path="/identidade-visual" element={<ProtectedRoute allowedRoles={["admin"]}><IdentidadeVisual /></ProtectedRoute>} />
                <Route path="/usuarios" element={<ProtectedRoute allowedRoles={["admin"]}><Usuarios /></ProtectedRoute>} />
                <Route path="/minha-assinatura" element={<ProtectedRoute allowedRoles={["admin"]}><MinhaAssinatura /></ProtectedRoute>} />
                <Route path="/notificacoes" element={<ProtectedRoute allowedRoles={["admin", "medico", "recepcionista"]}><Notificacoes /></ProtectedRoute>} />
                <Route path="/auditoria" element={<ProtectedRoute allowedRoles={["admin"]}><Auditoria /></ProtectedRoute>} />
                <Route path="/admin-saas" element={<ProtectedRoute allowedRoles={["super_admin"]}><AdminSaaS /></ProtectedRoute>} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </SubscriptionProvider>
          </BrandingProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
