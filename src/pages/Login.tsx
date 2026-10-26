import { useEffect, useState } from "react";
import { IDLE_LOGOUT_FLAG } from "@/components/IdleTimeoutGuard";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Stethoscope, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";

type Step = "login" | "signup";

const segmentOptions = [
  { value: "clinica_geral", label: "Clínica Geral" },
  { value: "odontologia", label: "Odontologia" },
  { value: "dermatologia", label: "Dermatologia" },
  { value: "psicologia", label: "Psicologia" },
  { value: "fisioterapia", label: "Fisioterapia" },
  { value: "estetica", label: "Estética" },
];

const Login = () => {
  const [step, setStep] = useState<Step>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Signup fields
  const [signupClinicName, setSignupClinicName] = useState("");
  const [signupClinicEmail, setSignupClinicEmail] = useState("");
  const [signupSegment, setSignupSegment] = useState("");
  const [signupAdminName, setSignupAdminName] = useState("");
  const [signupAdminEmail, setSignupAdminEmail] = useState("");
  const [signupAdminPassword, setSignupAdminPassword] = useState("");

  const navigate = useNavigate();
  const { session, role } = useAuth();

  useEffect(() => {
    if (sessionStorage.getItem(IDLE_LOGOUT_FLAG)) {
      sessionStorage.removeItem(IDLE_LOGOUT_FLAG);
      toast.warning("Sessão expirada por inatividade. Faça login novamente para continuar.", { duration: 8000 });
    }
  }, []);

  if (session) {
    return <Navigate to={role === "super_admin" ? "/admin-saas" : "/dashboard"} replace />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      toast.error("E-mail ou senha inválidos.");
    } else {
      // role will load via AuthContext and Navigate above will route correctly
    }
    setIsLoading(false);
  };

  const handleClinicSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("register-clinic", {
        body: {
          clinicName: signupClinicName,
          clinicEmail: signupClinicEmail,
          clinicPassword: "not-used",
          adminEmail: signupAdminEmail,
          adminPassword: signupAdminPassword,
          adminFullName: signupAdminName,
          segment: signupSegment || null,
        },
      });
      if (error || data?.error) {
        toast.error(data?.error || "Erro ao criar clínica");
      } else {
        toast.success("Clínica criada com sucesso! Faça login para acessar.");
        setEmail(signupAdminEmail);
        setStep("login");
      }
    } catch {
      toast.error("Erro de conexão");
    }
    setIsLoading(false);
  };

  const slideVariant = {
    enter: { opacity: 0, x: 30 },
    center: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -30 },
  };

  return (
    <div className="min-h-screen flex">
      {/* Left - Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-primary relative overflow-hidden items-center justify-center">
        <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary to-accent/30" />
        <div className="relative z-10 text-center px-12">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="w-20 h-20 rounded-2xl bg-primary-foreground/10 backdrop-blur flex items-center justify-center mx-auto mb-8">
              <Stethoscope className="w-10 h-10 text-primary-foreground" />
            </div>
            <h1 className="text-4xl font-bold text-primary-foreground mb-4">ClinicaPro</h1>
            <p className="text-lg text-primary-foreground/80 max-w-md mx-auto leading-relaxed">
              Gestão completa para sua clínica. Organização, controle e eficiência em um só lugar.
            </p>
          </motion.div>
        </div>
        <div className="absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-accent/10" />
        <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-primary-foreground/5" />
      </div>

      {/* Right - Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
              <Stethoscope className="w-5 h-5 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">ClinicaPro</h1>
          </div>

          <AnimatePresence mode="wait">
            {/* LOGIN */}
            {step === "login" && (
              <motion.div key="login" variants={slideVariant} initial="enter" animate="center" exit="exit" transition={{ duration: 0.3 }}>
                <div className="mb-8">
                  <h2 className="text-2xl font-bold text-foreground">Entrar no sistema</h2>
                  <p className="text-muted-foreground mt-1">Use seu e-mail e senha para acessar.</p>
                </div>

                <form onSubmit={handleLogin} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="email">E-mail</Label>
                    <Input id="email" type="email" placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Senha</Label>
                    <div className="relative">
                      <Input id="password" type={showPassword ? "text" : "password"} placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} className="h-11 pr-10" required minLength={6} />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <Button type="submit" className="w-full h-11 text-sm font-semibold" disabled={isLoading}>
                    {isLoading ? "Entrando..." : "Entrar"}
                  </Button>
                </form>

                <p className="text-center text-sm text-muted-foreground mt-6">
                  Não tem uma clínica cadastrada?{" "}
                  <button type="button" onClick={() => setStep("signup")} className="text-primary hover:underline font-medium">
                    Criar conta
                  </button>
                </p>
              </motion.div>
            )}

            {/* CLINIC SIGNUP */}
            {step === "signup" && (
              <motion.div key="signup" variants={slideVariant} initial="enter" animate="center" exit="exit" transition={{ duration: 0.3 }}>
                <button onClick={() => setStep("login")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
                  <ArrowLeft className="w-4 h-4" /> Voltar ao login
                </button>
                <div className="mb-6">
                  <h2 className="text-2xl font-bold text-foreground">Cadastrar Clínica</h2>
                  <p className="text-muted-foreground mt-1">Crie sua conta e comece a usar o ClinicaPro.</p>
                </div>

                <form onSubmit={handleClinicSignup} className="space-y-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Dados da Clínica</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sClinicName">Nome da clínica</Label>
                    <Input id="sClinicName" placeholder="Clínica Saúde Total" value={signupClinicName} onChange={(e) => setSignupClinicName(e.target.value)} className="h-11" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sClinicEmail">E-mail da clínica</Label>
                    <Input id="sClinicEmail" type="email" placeholder="contato@clinica.com" value={signupClinicEmail} onChange={(e) => setSignupClinicEmail(e.target.value)} className="h-11" required />
                  </div>
                  <div className="space-y-2">
                    <Label>Segmento da clínica</Label>
                    <Select value={signupSegment} onValueChange={setSignupSegment}>
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder="Selecione o segmento" />
                      </SelectTrigger>
                      <SelectContent>
                        {segmentOptions.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="pt-2 space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Conta do Administrador</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sAdminName">Nome completo</Label>
                    <Input id="sAdminName" placeholder="Dr. João Silva" value={signupAdminName} onChange={(e) => setSignupAdminName(e.target.value)} className="h-11" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sAdminEmail">E-mail pessoal</Label>
                    <Input id="sAdminEmail" type="email" placeholder="joao@email.com" value={signupAdminEmail} onChange={(e) => setSignupAdminEmail(e.target.value)} className="h-11" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sAdminPassword">Senha</Label>
                    <Input id="sAdminPassword" type="password" placeholder="••••••••" value={signupAdminPassword} onChange={(e) => setSignupAdminPassword(e.target.value)} className="h-11" required minLength={6} />
                  </div>

                  <Button type="submit" className="w-full h-11 text-sm font-semibold mt-2" disabled={isLoading}>
                    {isLoading ? "Criando..." : "Criar clínica e conta"}
                  </Button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default Login;
