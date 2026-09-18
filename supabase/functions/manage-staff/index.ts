import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Não autorizado" }, 401);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user: caller }, error: uErr } = await userClient.auth.getUser();
    if (uErr || !caller) return json({ error: "Não autorizado" }, 401);

    // Resolve caller's clinic and roles (helpers live in a private schema
    // and are not reachable via the public API/PostgREST).
    const { data: profile } = await admin
      .from("profiles").select("clinic_id").eq("user_id", caller.id).maybeSingle();
    const { data: callerRoles } = await admin
      .from("user_roles").select("role, clinic_id").eq("user_id", caller.id);

    const isAdmin = !!callerRoles?.some((r) => r.role === "admin" || r.role === "super_admin");
    if (!isAdmin) return json({ error: "Apenas administradores" }, 403);

    // Admin may target their own clinic; super_admin can pass clinicId explicitly.
    const bodyText = await req.text();
    const parsedBody = bodyText ? JSON.parse(bodyText) : {};
    const clinicId =
      profile?.clinic_id ??
      callerRoles?.find((r) => r.clinic_id)?.clinic_id ??
      (parsedBody.clinicId as string | undefined);
    if (!clinicId) return json({ error: "Clínica não encontrada" }, 400);

    const body = parsedBody;
    const action = body.action as string;

    if (action === "list") {
      const page = Math.max(1, Number(body.page ?? 1));
      const pageSize = Math.min(100, Math.max(1, Number(body.pageSize ?? 20)));
      const search = String(body.search ?? "").trim().toLowerCase();

      const { data: roles } = await admin
        .from("user_roles")
        .select("user_id, role")
        .eq("clinic_id", clinicId);
      if (!roles?.length) {
        return json({ staff: [], total: 0, counts: { total: 0, active: 0, inactive: 0, doctors: 0 } });
      }

      const ids = roles.map((r) => r.user_id);
      const { data: profiles } = await admin
        .from("profiles")
        .select("user_id, full_name, is_active, must_change_password")
        .in("user_id", ids);

      // Um único lookup de auth para montar e-mails/último acesso
      const { data: authList } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const authMap = new Map((authList?.users ?? []).map((u) => [u.id, u]));

      const all = roles.map((r) => {
        const p = profiles?.find((x) => x.user_id === r.user_id);
        const au = authMap.get(r.user_id);
        return {
          user_id: r.user_id,
          full_name: p?.full_name || "Sem nome",
          email: au?.email ?? "",
          role: r.role,
          is_active: p?.is_active ?? true,
          must_change_password: p?.must_change_password ?? false,
          last_sign_in_at: au?.last_sign_in_at ?? null,
          created_at: au?.created_at ?? null,
        };
      });

      const counts = {
        total: all.length,
        active: all.filter((s) => s.is_active).length,
        inactive: all.filter((s) => !s.is_active).length,
        doctors: all.filter((s) => s.role === "medico").length,
      };

      const matched = search
        ? all.filter(
            (s) =>
              s.full_name.toLowerCase().includes(search) ||
              s.email.toLowerCase().includes(search),
          )
        : all;
      matched.sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR"));

      const from = (page - 1) * pageSize;
      return json({
        staff: matched.slice(from, from + pageSize),
        total: matched.length,
        counts,
      });
    }


    const targetUserId = body.userId as string;
    if (!targetUserId) return json({ error: "userId obrigatório" }, 400);
    if (targetUserId === caller.id && action !== "update_profile") {
      return json({ error: "Você não pode alterar seu próprio acesso" }, 400);
    }

    // Confirm target belongs to same clinic
    const { data: targetRole } = await admin
      .from("user_roles")
      .select("clinic_id, role")
      .eq("user_id", targetUserId)
      .maybeSingle();
    if (!targetRole || targetRole.clinic_id !== clinicId) {
      return json({ error: "Usuário não pertence à sua clínica" }, 403);
    }

    if (action === "update_role") {
      const newRole = body.role as string;
      if (!["admin", "medico", "recepcionista"].includes(newRole)) {
        return json({ error: "Função inválida" }, 400);
      }
      await admin
        .from("user_roles")
        .update({ role: newRole })
        .eq("user_id", targetUserId)
        .eq("clinic_id", clinicId);
      return json({ success: true });
    }

    if (action === "update_profile") {
      const updates: Record<string, unknown> = {};
      if (typeof body.full_name === "string") updates.full_name = body.full_name;
      if (Object.keys(updates).length === 0) return json({ error: "Nada para atualizar" }, 400);
      await admin.from("profiles").update(updates).eq("user_id", targetUserId);
      return json({ success: true });
    }

    if (action === "toggle_active") {
      const isActive = !!body.is_active;
      await admin.from("profiles").update({ is_active: isActive }).eq("user_id", targetUserId);
      // Optional: ban user via auth to prevent login
      await admin.auth.admin.updateUserById(targetUserId, {
        ban_duration: isActive ? "none" : "876000h",
      });
      return json({ success: true });
    }

    if (action === "reset_password") {
      const newPassword = body.password as string;
      if (
        !newPassword || newPassword.length < 8 ||
        !/[A-Za-zÀ-ÿ]/.test(newPassword) || !/[0-9]/.test(newPassword)
      ) {
        return json({ error: "A senha deve ter no mínimo 8 caracteres, incluindo pelo menos uma letra e um número" }, 400);
      }
      const mustChange = body.must_change_password !== false;
      await admin.auth.admin.updateUserById(targetUserId, { password: newPassword });
      await admin
        .from("profiles")
        .update({ must_change_password: mustChange })
        .eq("user_id", targetUserId);
      return json({ success: true });
    }

    return json({ error: "Ação inválida" }, 400);
  } catch (e: unknown) {
    return json({ error: e instanceof Error ? e.message : "Erro" }, 500);
  }
});
