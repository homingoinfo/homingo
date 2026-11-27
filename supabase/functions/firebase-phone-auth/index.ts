import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { createRemoteJWKSet, jwtVerify } from "https://esm.sh/jose@5.9.6";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const firebaseKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const firebaseProjectId = Deno.env.get("FIREBASE_PROJECT_ID");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!firebaseProjectId || !supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
      console.error("Firebase phone auth is missing required server configuration");
      return jsonResponse({ error: "Phone sign-in is not configured yet." }, 500);
    }

    const { firebaseIdToken, mode = "sign-in" } = await req.json();
    if (typeof firebaseIdToken !== "string" || !["sign-in", "sign-up"].includes(mode)) {
      return jsonResponse({ error: "A verified phone token and valid sign-in mode are required." }, 400);
    }

    const { payload } = await jwtVerify(firebaseIdToken, firebaseKeys, {
      audience: firebaseProjectId,
      issuer: `https://securetoken.google.com/${firebaseProjectId}`,
    });

    const firebaseClaims = payload.firebase as { sign_in_provider?: string } | undefined;
    const phone = typeof payload.phone_number === "string" ? payload.phone_number : "";
    if (
      !payload.sub ||
      payload.phone_number_verified !== true ||
      firebaseClaims?.sign_in_provider !== "phone" ||
      !/^\+[1-9]\d{7,14}$/.test(phone)
    ) {
      return jsonResponse({ error: "Firebase did not verify this phone number." }, 401);
    }

    const admin = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const publicClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const phoneCandidates = phone.startsWith("+91") ? [phone, phone.slice(3)] : [phone];
    const { data: profile, error: profileLookupError } = await admin
      .from("profiles")
      .select("user_id")
      .in("phone", phoneCandidates)
      .maybeSingle();

    if (profileLookupError) {
      console.error("Phone profile lookup failed:", profileLookupError);
      return jsonResponse({ error: "Could not look up this phone number." }, 500);
    }

    if (mode === "sign-in" && !profile?.user_id) {
      return jsonResponse({ error: "No account is linked to this phone. Please sign up first." }, 404);
    }

    if (mode === "sign-up" && profile?.user_id) {
      return jsonResponse({ error: "An account already uses this phone. Please sign in instead." }, 409);
    }

    let userId = profile?.user_id as string | undefined;
    let newUserPassword: string | undefined;

    if (!userId) {
      newUserPassword = crypto.randomUUID();
      const { data: createdUser, error: createError } = await admin.auth.admin.createUser({
        phone,
        phone_confirm: true,
        password: newUserPassword,
        user_metadata: { phone, auth_provider: "firebase-phone" },
      });

      if (createError || !createdUser.user) {
        console.error("Failed to create phone account:", createError);
        return jsonResponse({ error: createError?.message ?? "Could not create your account." }, 400);
      }

      userId = createdUser.user.id;
      const { error: profileError } = await admin.from("profiles").upsert(
        {
          user_id: userId,
          phone,
          phone_verified: true,
          phone_verified_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );

      if (profileError) {
        console.error("Failed to save verified phone profile:", profileError);
        const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
        if (deleteError) console.error("Failed to remove incomplete phone account:", deleteError);
        return jsonResponse({ error: "Could not save your verified phone number." }, 500);
      }
    }

    const { data: userData, error: userError } = await admin.auth.admin.getUserById(userId);
    if (userError || !userData.user) {
      console.error("Phone account lookup failed:", userError);
      return jsonResponse({ error: "Could not retrieve your account." }, 500);
    }

    const user = userData.user;
    if (user.phone && user.phone !== phone) {
      return jsonResponse({ error: "This account is linked to a different phone number." }, 409);
    }

    if (user.phone !== phone || !user.phone_confirmed_at) {
      const { error: updateError } = await admin.auth.admin.updateUserById(user.id, {
        phone,
        phone_confirm: true,
      });
      if (updateError) {
        console.error("Failed to link verified phone to account:", updateError);
        return jsonResponse({ error: "Could not link this phone to your account." }, 409);
      }
    }

    let sessionData;
    if (user.email) {
      const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
        type: "magiclink",
        email: user.email,
      });
      const tokenHash = linkData?.properties?.hashed_token;

      if (linkError || !tokenHash) {
        console.error("Failed to generate account session:", linkError);
        return jsonResponse({ error: "Could not create a sign-in session." }, 500);
      }

      const { data, error } = await publicClient.auth.verifyOtp({
        token_hash: tokenHash,
        type: "magiclink",
      });
      if (error || !data.session) {
        console.error("Failed to exchange account link for session:", error);
        return jsonResponse({ error: "Could not create a sign-in session." }, 500);
      }
      sessionData = data;
    } else {
      const isFirebasePhoneAccount = user.user_metadata?.auth_provider === "firebase-phone";
      if (!isFirebasePhoneAccount) {
        return jsonResponse({
          error: "This account needs an email address before phone sign-in can be enabled.",
        }, 409);
      }

      const password = newUserPassword ?? crypto.randomUUID();
      if (!newUserPassword) {
        const { error: passwordError } = await admin.auth.admin.updateUserById(user.id, { password });
        if (passwordError) {
          console.error("Failed to prepare phone account session:", passwordError);
          return jsonResponse({ error: "Could not create a sign-in session." }, 500);
        }
      }

      const { data, error } = await publicClient.auth.signInWithPassword({ phone, password });
      if (error || !data.session) {
        console.error("Failed to create phone account session:", error);
        return jsonResponse({ error: "Could not create a sign-in session." }, 500);
      }
      sessionData = data;
    }

    return jsonResponse({ success: true, session: sessionData.session });
  } catch (error) {
    console.error("Firebase phone authentication failed:", error);
    return jsonResponse({ error: "Phone verification failed. Please try again." }, 401);
  }
});
