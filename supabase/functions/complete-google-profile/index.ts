import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const authHeader = req.headers.get("Authorization");

    if (!supabaseUrl || !anonKey || !serviceRoleKey || !authHeader) {
      return new Response(JSON.stringify({ error: "Profile setup is not configured." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const publicClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: { user }, error: userError } = await publicClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Please sign in again." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { phone, password, fullName, location } = await req.json();
    if (
      typeof phone !== "string" ||
      !/^\+91[6-9]\d{9}$/.test(phone) ||
      typeof password !== "string" ||
      password.length < 6 ||
      typeof fullName !== "string" ||
      !fullName.trim() ||
      typeof location !== "string" ||
      !location.trim() ||
      location.trim().length > 120
    ) {
      return new Response(JSON.stringify({ error: "Enter your name, mobile number, and location." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: existingProfile, error: existingProfileError } = await admin
      .from("profiles")
      .select("user_id")
      .or(`phone.eq.${phone},phone.eq.${phone.slice(3)}`)
      .neq("user_id", user.id)
      .maybeSingle();

    if (existingProfileError) {
      console.error("Could not check whether the mobile number is already in use:", existingProfileError);
      return new Response(JSON.stringify({ error: "Could not verify this mobile number. Please try again." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (existingProfile) {
      return new Response(JSON.stringify({ error: "This mobile number is already linked to another account." }), {
        status: 409,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { error: updateError } = await admin.auth.admin.updateUserById(user.id, {
      password,
      user_metadata: { ...user.user_metadata, full_name: fullName, phone, location: location.trim() },
    });
    if (updateError) {
      return new Response(JSON.stringify({ error: updateError.message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { error: profileError } = await admin.from("profiles").upsert(
      { user_id: user.id, name: fullName.trim(), phone, location: location.trim() },
      { onConflict: "user_id" },
    );
    if (profileError) {
      console.error("Could not save the completed profile:", profileError);
      return new Response(JSON.stringify({ error: "Could not save your profile. Please try again." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Could not complete profile setup." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
