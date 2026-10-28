import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Médicos ativos da clínica atual (user_id + nome). */
export function useClinicDoctors(clinicId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["clinic-doctors", clinicId],
    queryFn: async () => {
      if (!clinicId) return [] as { user_id: string; full_name: string }[];
      const { data: roles } = await supabase
        .from("user_roles").select("user_id").eq("clinic_id", clinicId).eq("role", "medico");
      const ids = (roles ?? []).map((r) => r.user_id);
      if (!ids.length) return [];
      const { data: profs } = await supabase
        .from("profiles").select("user_id, full_name").in("user_id", ids).eq("is_active", true).order("full_name");
      return (profs ?? []) as { user_id: string; full_name: string }[];
    },
    enabled: !!clinicId && enabled,
    staleTime: 5 * 60 * 1000,
  });
}
