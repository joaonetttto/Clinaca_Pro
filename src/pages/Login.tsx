import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Stethoscope, Eye, EyeOff, Building2, UserCircle, ArrowLeft, ShieldCheck, User, HeartPulse } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";

type Step = "clinic-login" | "role-select" | "user-login" | "clinic-signup";

const roleConfig = {
  admin: { label: "Administrador", icon: ShieldCheck, description: "Acesso total ao sistema" },
  medico: { label: "Médico", icon: HeartPulse, description: "Pacientes, agenda e prontuário" },
  recepcionista: { label: "Recepcionista", icon: User, description: "Pacientes e agenda" },
} as const;

const segmentOptions = [
  { value: "clinica_geral", label: "Clínica Geral" },
  { value: "odontologia", label: "Odontologia" },
  { value: "dermatologia", label: "Dermatologia" },
  { value: "psicologia", label: "Psicologia" },
  { value: "fisioterapia", label: "Fisioterapia" },
  { value: "estetica", label: "Estética" },
];

const Login = () => {
  const [step, setStep] = useState<Step>("clinic-login");
  const [clinicEmail, setClinicEmail] = useState("");
  const [clinicPassword, setClinicPassword] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [availableRoles, setAvailableRoles] = useState<string[]>([]);
  const [selectedRole, setSelectedRole] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showClinicPassword, setShowClinicPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Signup fields
  const [signupClinicName, setSignupClinicName] = useState("");
  const [signupClinicEmail, setSignupClinicEmail] = useState("");
  const [signupClinicPassword, setSignupClinicPassword] = useState("");
  const [signupSegment, setSignupSegment] = useState("");
  const [signupAdminName, setSignupAdminName] = useState("");
  const [signupAdminEmail, setSignupAdminEmail] = useState("");
  const [signupAdminPassword, setSignupAdminPassword] = useState("");

  const navigate = useNavigate();
  const { session } = useAuth();

  if (session) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleClinicLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("verify-clinic", {
        body: { email: clinicEmail, password: clinicPassword },
      });
      if (error || data?.error) {
        toast.error(data?.error || "Erro ao verificar clínica");
      } else {
        setClinicId(data.clinicId);
        setClinicName(data.clinicName);
        setAvailableRoles(data.availableRoles || ["admin", "medico", "recepcionista"]);
        setStep("role-select");
      }
    } catch {
      toast.error("Erro de conexão");
    }
    setIsLoading(false);
  };

  const handleRoleSelect = (role: string) => {
    setSelectedRole(role);
    setStep("user-login");
  };

  const handleUserLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      toast.error("E-mail ou senha inválidos.");
    } else {
      localStorage.setItem("clinicId", clinicId);
      localStorage.setItem("clinicName", clinicName);
      navigate("/dashboard");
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
          clinicPassword: signupClinicPassword,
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
        setClinicEmail(signupClinicEmail);
        setStep("clinic-login");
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
            <h1 className="text-4xl font-bold text-primary-foreground mb-4">ClinicPro</h1>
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
            <h1 className="text-2xl font-bold text-foreground">ClinicPro</h1>
          </div>

          <AnimatePresence mode="wait">
            {/* STEP 1: Clinic Login */}
            {step === "clinic-login" && (
              <motion.div key="clinic-login" variants={slideVariant} initial="enter" animate="center" exit="exit" transition={{ duration: 0.3 }}>
                <div className="mb-8">
                  <div className="flex items-center gap-2 mb-2">
                    <Building2 className="w-5 h-5 text-primary" />
                    <span className="text-xs font-medium text-primary uppercase tracking-wider">Passo 1 de 3</span>
                  </div>
                  <h2 className="text-2xl font-bold text-foreground">Acesso da Clínica</h2>
                  <p className="text-muted-foreground mt-1">Entre com as credenciais da sua clínica.</p>
                </div>

                <form onSubmit={handleClinicLogin} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="clinicEmail">E-mail da clínica</Label>
                    <Input id="clinicEmail" type="email" placeholder="clinica@email.com" value={clinicEmail} onChange={(e) => setClinicEmail(e.target.value)} className="h-11" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="clinicPassword">Senha da clínica</Label>
                    <div className="relative">
                      <Input id="clinicPassword" type={showClinicPassword ? "text" : "password"} placeholder="••••••••" value={clinicPassword} onChange={(e) => setClinicPassword(e.target.value)} className="h-11 pr-10" required minLength={6} />
                      <button type="button" onClick={() => setShowClinicPassword(!showClinicPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                        {showClinicPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <Button type="submit" className="w-full h-11 text-sm font-semibold" disabled={isLoading}>
                    {isLoading ? "Verificando..." : "Acessar clínica"}
                  </Button>
                </form>

                <p className="text-center text-sm text-muted-foreground mt-6">
                  Não tem uma clínica cadastrada?{" "}
                  <button type="button" onClick={() => setStep("clinic-signup")} className="text-primary hover:underline font-medium">
                    Criar conta
                  </button>
                </p>
              </motion.div>
            )}

            {/* STEP 2: Role Selection */}
            {step === "role-select" && (
              <motion.div key="role-select" variants={slideVariant} initial="enter" animate="center" exit="exit" transition={{ duration: 0.3 }}>
                <button onClick={() => setStep("clinic-login")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
                  <ArrowLeft className="w-4 h-4" /> Voltar
                </button>
                <div className="mb-8">
                  <div className="flex items-center gap-2 mb-2">
                    <UserCircle className="w-5 h-5 text-primary" />
                    <span className="text-xs font-medium text-primary uppercase tracking-wider">Passo 2 de 3</span>
                  </div>
                  <h2 className="text-2xl font-bold text-foreground">Selecione seu perfil</h2>
                  <p className="text-muted-foreground mt-1">
                    <span className="font-medium text-foreground">{clinicName}</span> — Escolha como deseja acessar.
                  </p>
                </div>

                <div className="space-y-3">
                  {(["admin", "medico", "recepcionista"] as const).map((role) => {
                    const config = roleConfig[role];
                    return (
                      <button
                        key={role}
                        onClick={() => handleRoleSelect(role)}
                        className="w-full flex items-center gap-4 p-4 rounded-xl border border-border hover:border-primary/50 hover:bg-primary/5 transition-all text-left group"
                      >
                        <div className="w-11 h-11 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                          <config.icon className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">{config.label}</p>
                          <p className="text-xs text-muted-foreground">{config.description}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* STEP 3: User Login */}
            {step === "user-login" && (
              <motion.div key="user-login" variants={slideVariant} initial="enter" animate="center" exit="exit" transition={{ duration: 0.3 }}>
                <button onClick={() => setStep("role-select")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
                  <ArrowLeft className="w-4 h-4" /> Voltar
                </button>
                <div className="mb-8">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-medium text-primary uppercase tracking-wider">Passo 3 de 3</span>
                  </div>
                  <h2 className="text-2xl font-bold text-foreground">Login pessoal</h2>
                  <p className="text-muted-foreground mt-1">
                    Entrando como <span className="font-medium text-foreground">{roleConfig[selectedRole as keyof typeof roleConfig]?.label}</span> em <span className="font-medium text-foreground">{clinicName}</span>
                  </p>
                </div>

                <form onSubmit={handleUserLogin} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="email">Seu e-mail</Label>
                    <Input id="email" type="email" placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Sua senha</Label>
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
              </motion.div>
            )}

            {/* CLINIC SIGNUP */}
            {step === "clinic-signup" && (
              <motion.div key="clinic-signup" variants={slideVariant} initial="enter" animate="center" exit="exit" transition={{ duration: 0.3 }}>
                <button onClick={() => setStep("clinic-login")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
                  <ArrowLeft className="w-4 h-4" /> Voltar ao login
                </button>
                <div className="mb-6">
                  <h2 className="text-2xl font-bold text-foreground">Cadastrar Clínica</h2>
                  <p className="text-muted-foreground mt-1">Crie sua conta e comece a usar o ClinicPro.</p>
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
                    <Label htmlFor="sClinicPassword">Senha da clínica</Label>
                    <Input id="sClinicPassword" type="password" placeholder="••••••••" value={signupClinicPassword} onChange={(e) => setSignupClinicPassword(e.target.value)} className="h-11" required minLength={6} />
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
                    <Label htmlFor="sAdminPassword">Senha pessoal</Label>
                    <Input id="sAdminPassword" type="password" placeholder="••••••••" value={signupAdminPassword} onChange={(e) => setSignupAdminPassword(e.target.value)} className="h-11" required minLength={6} />
                  </div>

                  <Button type="submit" className="w-full h-11 text-sm font-semibold mt-2" disabled={isLoading}>
                    {isLoading ? "Criando..." : "Criar clínica"}
                  </Button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          <p className="text-center text-xs text-muted-foreground mt-8">
            © 2026 ClinicPro. Todos os direitos reservados.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
