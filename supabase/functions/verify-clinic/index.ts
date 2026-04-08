import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

const respond = (status: number, payload: Record<string, unknown>) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: jsonHeaders,
  });

const normalizeEmail = (value: string) => value.trim().toLowerCase();

async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [saltHex, originalHash] = storedHash.split(":");
  if (!saltHex || !originalHash) return false;
  const encoder = new TextEncoder();
  const data = encoder.encode(saltHex + password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashHex = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");
  return hashHex === originalHash;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      return respond(500, { error: "Configuração do servidor incompleta" });
    }

    const { email, password } = await req.json();
    const normalizedEmail = typeof email === "string" ? normalizeEmail(email) : "";

    if (!normalizedEmail || !password) {
      return respond(400, { error: "E-mail e senha são obrigatórios" });
    }

    const supabaseAdmin = createClient(
      supabaseUrl,
      serviceRoleKey
    );

    let clinic: { id: string; name: string; email: string; password_hash: string } | null = null;

    const { data: clinicByEmail, error } = await supabaseAdmin
      .from("clinics")
      .select("id, name, email, password_hash")
      .ilike("email", normalizedEmail)
      .maybeSingle();

    if (error) throw error;

    clinic = clinicByEmail;

    if (!clinic) {
      const { data: usersPage, error: usersError } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });

      if (usersError) throw usersError;

      const matchedUser = usersPage.users.find((user) => normalizeEmail(user.email ?? "") === normalizedEmail);

      if (matchedUser) {
        const { data: profile, error: profileError } = await supabaseAdmin
          .from("profiles")
          .select("clinic_id")
          .eq("user_id", matchedUser.id)
          .maybeSingle();

        if (profileError) throw profileError;

        if (profile?.clinic_id) {
          const { data: clinicByProfile, error: clinicByProfileError } = await supabaseAdmin
            .from("clinics")
            .select("id, name, email, password_hash")
            .eq("id", profile.clinic_id)
            .maybeSingle();

          if (clinicByProfileError) throw clinicByProfileError;
          clinic = clinicByProfile;
        }
      }
    }

    if (!clinic) {
      return respond(401, {
        error: "Clínica não encontrada. Use o e-mail da clínica cadastrado no onboarding ou o e-mail pessoal vinculado a uma clínica.",
      });
    }

    const valid = await verifyPassword(password, clinic.password_hash);
    if (!valid) {
      return respond(401, { error: "Senha da clínica inválida" });
    }

    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("clinic_id", clinic.id);

    const availableRoles = [...new Set(roles?.map(r => r.role) || [])];

    return new Response(JSON.stringify({
      clinicId: clinic.id,
      clinicName: clinic.name,
      availableRoles,
    }), {
      headers: jsonHeaders,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro interno";
    return respond(500, { error: message });
  }
});
