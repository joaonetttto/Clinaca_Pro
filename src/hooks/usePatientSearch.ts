import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { onlyDigits } from "@/lib/masks";

export function useDebounced<T>(value: T, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

export interface PatientSearchResult {
  id: string;
  full_name: string;
  cpf: string | null;
}

/**
 * Busca pacientes sob demanda no servidor (nome ou CPF), sem baixar a base inteira.
 */
export function usePatientSearch(
  clinicId: string | null,
  term: string,
  enabled = true,
  limit = 20,
  selectFields = "id, full_name, cpf",
) {
  const debounced = useDebounced(term.trim(), 300);

  const query = useQuery({
    queryKey: ["patient-search", clinicId, debounced, limit, selectFields],
    queryFn: async (): Promise<any[]> => {
      if (!clinicId) return [];
      let q = supabase
        .from("patients")
        .select(selectFields)
        .eq("clinic_id", clinicId)
        .order("full_name")
        .limit(limit);

      if (debounced) {
        const digits = onlyDigits(debounced);
        q = digits.length >= 3 ? q.ilike("cpf", `%${digits}%`) : q.ilike("full_name", `%${debounced}%`);
      }
      const { data } = await q;
      return (data ?? []) as any[];
    },
    enabled: enabled && !!clinicId,
  });

  return { ...query, patients: query.data ?? [], isSearching: query.isFetching && !!debounced };
}
