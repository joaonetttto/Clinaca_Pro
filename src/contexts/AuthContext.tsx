import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

interface AuthContextType {
  session: Session | null;
  user: User | null;
  role: AppRole | null;
  clinicId: string | null;
  clinicName: string | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  role: null,
  clinicId: null,
  clinicName: null,
  loading: true,
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [clinicId, setClinicId] = useState<string | null>(null);
  const [clinicName, setClinicName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchUserData = async (userId: string) => {
    // Fetch role
    const { data: roleData } = await supabase.rpc("get_user_role", { _user_id: userId });
    setRole(roleData as AppRole | null);

    // Fetch clinic_id from profile
    const { data: profile } = await supabase
      .from("profiles")
      .select("clinic_id")
      .eq("user_id", userId)
      .maybeSingle();

    const cId = profile?.clinic_id ?? null;
    setClinicId(cId);

    // Fetch clinic name
    if (cId) {
      const { data: clinic } = await supabase
        .from("clinics")
        .select("name")
        .eq("id", cId)
        .maybeSingle();
      setClinicName(clinic?.name ?? null);
    } else {
      setClinicName(null);
    }
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setSession(session);
        if (session?.user) {
          setTimeout(() => fetchUserData(session.user.id), 0);
        } else {
          setRole(null);
          setClinicId(null);
          setClinicName(null);
        }
        setLoading(false);
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        fetchUserData(session.user.id);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setRole(null);
    setClinicId(null);
    setClinicName(null);
  };

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, role, clinicId, clinicName, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
