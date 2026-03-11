import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as bcrypt from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { clinicName, clinicEmail, clinicPassword, adminEmail, adminPassword, adminFullName } = await req.json();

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

    // Check if clinic email already exists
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

    // Hash clinic password
    const passwordHash = await bcrypt.hash(clinicPassword);

    // Create clinic
    const { data: clinic, error: clinicError } = await supabaseAdmin
      .from("clinics")
      .insert({ name: clinicName, email: clinicEmail, password_hash: passwordHash })
      .select()
      .single();

    if (clinicError) throw clinicError;

    // Create admin user via Supabase Auth
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
      user_metadata: { full_name: adminFullName },
    });

    if (authError) {
      // Rollback clinic creation
      await supabaseAdmin.from("clinics").delete().eq("id", clinic.id);
      throw authError;
    }

    const userId = authData.user.id;

    // Update profile with clinic_id
    await supabaseAdmin
      .from("profiles")
      .update({ clinic_id: clinic.id })
      .eq("user_id", userId);

    // Assign admin role
    await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: userId, role: "admin", clinic_id: clinic.id });

    return new Response(JSON.stringify({ success: true, clinicId: clinic.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
