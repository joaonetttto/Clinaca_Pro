import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const defaultServices: Record<string, string[]> = {
  clinica_geral: ["Consulta clínica", "Retorno", "Avaliação geral"],
  odontologia: ["Limpeza", "Restauração", "Canal", "Clareamento", "Extração"],
  dermatologia: ["Consulta dermatológica", "Tratamento de acne", "Remoção de sinais"],
  psicologia: ["Consulta inicial", "Sessão de terapia", "Avaliação psicológica"],
  fisioterapia: ["Sessão de fisioterapia", "RPG", "Reabilitação motora"],
  estetica: ["Limpeza de pele", "Botox", "Preenchimento facial"],
};

// Password hashing using PBKDF2-SHA256 (Web Crypto API).
// Format: pbkdf2$sha256$<iterations>$<saltHex>$<hashHex>
// PBKDF2 with a high iteration count provides strong resistance to brute-force
// attacks, unlike a single SHA-256 pass. Complies with the project constraint
// that only the Web Crypto API be used for hashing in Edge Functions.
const PBKDF2_ITERATIONS = 210_000;
const PBKDF2_KEY_LEN_BITS = 256;

function toHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"],
  );
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    keyMaterial,
    PBKDF2_KEY_LEN_BITS,
  );
  return `pbkdf2$sha256$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(derived)}`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { clinicName, clinicEmail, clinicPassword, adminEmail, adminPassword, adminFullName, segment } = await req.json();

    if (!clinicName || !clinicEmail || !clinicPassword || !adminEmail || !adminPassword || !adminFullName) {
      return new Response(JSON.stringify({ error: "Todos os campos são obrigatórios" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: existingClinic } = await supabaseAdmin
      .from("clinics")
      .select("id")
      .eq("email", clinicEmail)
      .maybeSingle();

    if (existingClinic) {
      return new Response(JSON.stringify({ error: "Já existe uma clínica com este e-mail" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Credentials are handled exclusively by Supabase Auth (below); we do not
    // store any password material in the `clinics` application table.
    void clinicPassword;

    const { data: clinic, error: clinicError } = await supabaseAdmin
      .from("clinics")
      .insert({ name: clinicName, email: clinicEmail, segment: segment || null })
      .select()
      .single();

    if (clinicError) throw clinicError;

    // Seed default services based on segment
    if (segment && defaultServices[segment]) {
      const serviceRows = defaultServices[segment].map((name) => ({
        clinic_id: clinic.id,
        name,
      }));
      await supabaseAdmin.from("services").insert(serviceRows);
    }

    // Seed 7-day trial subscription
    const today = new Date();
    const trialEnd = new Date();
    trialEnd.setDate(today.getDate() + 7);
    await supabaseAdmin.from("subscriptions").insert({
      clinic_id: clinic.id,
      plan: "ClinicaPro",
      status: "trial",
      start_date: today.toISOString().split("T")[0],
      end_date: trialEnd.toISOString().split("T")[0],
      amount: 99.90,
    });

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
      user_metadata: { full_name: adminFullName },
    });

    if (authError) {
      await supabaseAdmin.from("clinics").delete().eq("id", clinic.id);
      throw authError;
    }

    const userId = authData.user.id;

    await supabaseAdmin
      .from("profiles")
      .update({ clinic_id: clinic.id })
      .eq("user_id", userId);

    await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: userId, role: "admin", clinic_id: clinic.id });

    return new Response(JSON.stringify({ success: true, clinicId: clinic.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro interno";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
