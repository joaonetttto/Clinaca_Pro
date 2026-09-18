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
 * Suporta paginação no servidor via `page` (1-indexado).
 */
export function usePatientSearch(
  clinicId: string | null,
  term: string,
  enabled = true,
  limit = 20,
  selectFields = "id, full_name, cpf",
  page = 1,
) {
  const debounced = useDebounced(term.trim(), 300);

  const query = useQuery({
    queryKey: ["patient-search", clinicId, debounced, limit, selectFields, page],
    queryFn: async (): Promise<{ rows: any[]; total: number }> => {
      if (!clinicId) return { rows: [], total: 0 };
      const from = (page - 1) * limit;
      let q = supabase
        .from("patients")
        .select(selectFields, { count: "exact" })
        .eq("clinic_id", clinicId)
        .order("full_name")
        .range(from, from + limit - 1);

      if (debounced) {
        const digits = onlyDigits(debounced);
        q = digits.length >= 3 ? q.ilike("cpf", `%${digits}%`) : q.ilike("full_name", `%${debounced}%`);
      }
      const { data, count } = await q;
      return { rows: (data ?? []) as any[], total: count ?? 0 };
    },
    enabled: enabled && !!clinicId,
    placeholderData: (prev) => prev,
  });

  return {
    ...query,
    patients: query.data?.rows ?? [],
    total: query.data?.total ?? 0,
    isSearching: query.isFetching && !!debounced,
  };
}

