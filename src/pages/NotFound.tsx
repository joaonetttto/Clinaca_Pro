import { useNavigate, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { motion } from "framer-motion";
import { Compass, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { session, role } = useAuth();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  const destination = session
    ? role === "super_admin"
      ? "/admin-saas"
      : "/dashboard"
    : "/login";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col items-center"
      >
        <div className="relative mb-8">
          <div className="absolute inset-0 blur-2xl bg-primary/20 rounded-full" />
          <div className="relative rounded-full bg-primary/10 flex items-center justify-center w-24 h-24">
            <Compass className="w-12 h-12 text-primary" />
          </div>
        </div>

        <p className="text-7xl font-extrabold text-primary tracking-tight leading-none">
          404
        </p>
        <h1 className="mt-4 text-2xl font-bold text-foreground">
          Página não encontrada
        </h1>
        <p className="mt-2 max-w-md text-muted-foreground">
          A página que você procura não existe ou foi movida. Verifique o
          endereço ou volte para uma área válida do sistema.
        </p>

        <Button
          onClick={() => navigate(destination)}
          className="mt-8 gap-2"
          size="lg"
        >
          <ArrowLeft className="w-4 h-4" />
          {session ? "Voltar ao Dashboard" : "Ir para o Login"}
        </Button>
      </motion.div>
    </div>
  );
};

export default NotFound;
