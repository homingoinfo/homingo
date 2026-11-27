import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify the caller is an admin
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: caller }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !caller) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check caller is admin
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: caller.id,
      _role: "admin",
    });

    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Admin access required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { email, user_id: targetUserId } = await req.json();

    let resolvedUserId = targetUserId;

    // If email provided, look up user by email using admin API
    if (email && !targetUserId) {
      const { data: { users }, error: listError } = await supabase.auth.admin.listUsers();
      if (listError) {
        return new Response(JSON.stringify({ error: "Failed to look up users" }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const found = users.find((u: any) => u.email?.toLowerCase() === email.toLowerCase());
      if (!found) {
        return new Response(
          JSON.stringify({ error: "No user found with that email. Make sure the user has signed up first." }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      resolvedUserId = found.id;
    }

    if (!resolvedUserId) {
      return new Response(JSON.stringify({ error: "Email or user_id is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check current admin count (max 5)
    const { count: adminCount } = await supabase
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("role", "admin");

    if ((adminCount || 0) >= 5) {
      return new Response(
        JSON.stringify({ error: "Maximum 5 admins allowed. Remove an existing admin first." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if already admin
    const { data: alreadyAdmin } = await supabase.rpc("has_role", {
      _user_id: resolvedUserId,
      _role: "admin",
    });

    if (alreadyAdmin) {
      return new Response(
        JSON.stringify({ error: "User is already an admin" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: existingRole, error: roleLookupError } = await supabase
      .from("user_roles")
      .select("id")
      .eq("user_id", resolvedUserId)
      .limit(1)
      .maybeSingle();

    if (roleLookupError) {
      return new Response(
        JSON.stringify({ error: "Failed to look up the user's current role" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { error: roleUpdateError } = existingRole
      ? await supabase
        .from("user_roles")
        .update({ role: "admin" })
        .eq("id", existingRole.id)
      : await supabase
        .from("user_roles")
        .insert({ user_id: resolvedUserId, role: "admin" });

    if (roleUpdateError) {
      return new Response(
        JSON.stringify({ error: "Failed to grant admin role: " + roleUpdateError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Admin access granted to ${email || resolvedUserId}`,
        user_id: resolvedUserId,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("Error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
