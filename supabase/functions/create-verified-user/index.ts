import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, password, name, phone, referralCode } = await req.json();

    if (!email || !password || !name) {
      return new Response(
        JSON.stringify({ error: "Email, password, and name are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Initialize Supabase client with service role key
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Check if user already exists
    const { data: existingUsers } = await supabase.auth.admin.listUsers();
    const userExists = existingUsers?.users?.find(u => u.email === email);

    if (userExists) {
      return new Response(
        JSON.stringify({ error: "User already registered" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create user with email_confirm = true (pre-verified since phone was verified)
    const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
      email: email,
      password: password,
      email_confirm: true, // Auto-confirm since phone was verified
      user_metadata: {
        full_name: name,
        phone: phone,
      }
    });

    if (createError || !newUser.user) {
      console.error("Failed to create user:", createError);
      return new Response(
        JSON.stringify({ error: createError?.message || "Failed to create user account" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = newUser.user.id;
    console.log("User created:", userId);

    // Update profile with phone number and verified status
    if (phone) {
      await supabase.from('profiles').upsert({
        user_id: userId,
        name: name,
        phone: phone,
        phone_verified: true,
        phone_verified_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });

      // Grant phone verified badge
      await supabase.rpc('grant_phone_verified_badge', {
        user_id_param: userId
      });
    }

    // Process referral if code exists
    if (referralCode) {
      try {
        await supabase.rpc('process_referral', {
          referral_code_param: referralCode,
          new_user_id: userId,
        });
        console.log("Referral processed for:", referralCode);
      } catch (err) {
        console.error("Error processing referral:", err);
      }
    }

    console.log("User created successfully:", email);

    return new Response(
      JSON.stringify({ 
        success: true, 
        userId: userId,
        message: "Account created successfully"
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("Error creating user:", error);
    const errorMessage = error instanceof Error ? error.message : "Failed to create user";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
