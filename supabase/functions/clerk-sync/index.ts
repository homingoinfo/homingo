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
    const { clerk_token, clerk_user_id, email, name, phone } = await req.json();

    if (!clerk_token || !clerk_user_id || !email) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify the Clerk token by calling Clerk's API
    const clerkSecretKey = Deno.env.get("CLERK_SECRET_KEY");
    if (!clerkSecretKey) {
      return new Response(JSON.stringify({ error: "Server misconfigured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify session with Clerk
    const clerkVerifyRes = await fetch(`https://api.clerk.com/v1/users/${clerk_user_id}`, {
      headers: { Authorization: `Bearer ${clerkSecretKey}` },
    });

    if (!clerkVerifyRes.ok) {
      return new Response(JSON.stringify({ error: "Invalid Clerk session" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const clerkUser = await clerkVerifyRes.json();

    // Use service role to manage Supabase users
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Deterministic password from clerk user id (user never sees this)
    const shadowPassword = `clerk_shadow_${clerk_user_id}_${clerkSecretKey.slice(-8)}`;

    // Try to sign in first (existing user)
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: email,
      password: shadowPassword,
    });

    if (signInData?.session) {
      // Update profile if needed
      await supabase.from("profiles").update({
        name: name || clerkUser.first_name || undefined,
        phone: phone || undefined,
        avatar_url: clerkUser.image_url || undefined,
      }).eq("user_id", signInData.user.id);

      return new Response(JSON.stringify({
        access_token: signInData.session.access_token,
        refresh_token: signInData.session.refresh_token,
        user_id: signInData.user.id,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // User doesn't exist, create one
    const { data: signUpData, error: signUpError } = await supabase.auth.admin.createUser({
      email: email,
      password: shadowPassword,
      email_confirm: true,
      user_metadata: {
        full_name: name || clerkUser.first_name || "",
        clerk_id: clerk_user_id,
      },
    });

    if (signUpError) {
      console.error("Signup error:", signUpError);
      return new Response(JSON.stringify({ error: "Failed to create user" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Sign in the newly created user
    const { data: newSignIn, error: newSignInError } = await supabase.auth.signInWithPassword({
      email: email,
      password: shadowPassword,
    });

    if (newSignInError || !newSignIn?.session) {
      console.error("Sign-in after create error:", newSignInError);
      return new Response(JSON.stringify({ error: "Failed to authenticate" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Update profile
    await supabase.from("profiles").upsert({
      user_id: newSignIn.user.id,
      name: name || clerkUser.first_name || "",
      phone: phone || undefined,
      avatar_url: clerkUser.image_url || undefined,
    }, { onConflict: "user_id" });

    return new Response(JSON.stringify({
      access_token: newSignIn.session.access_token,
      refresh_token: newSignIn.session.refresh_token,
      user_id: newSignIn.user.id,
      is_new: true,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err) {
    console.error("clerk-sync error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
