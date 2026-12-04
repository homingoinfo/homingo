import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const allowedOrigins = new Set([
  "https://homingo.app",
  "https://homingo.site",
  "https://www.homingo.site",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
  "https://towny-main.vercel.app",
]);

const jsonResponse = (req: Request, body: Record<string, unknown>, status = 200) => {
  const origin = req.headers.get("Origin") ?? "";

  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...(allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Content-Type": "application/json",
      "Vary": "Origin",
    },
  });
};

const hashIdentifier = async (value: string, secret: string) => {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, "0")).join("");
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return jsonResponse(req, { ok: true });
  }
  if (req.method !== "POST") {
    return jsonResponse(req, { ok: false, message: "Method not allowed." }, 405);
  }

  try {
    const body = await req.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320 || !password || password.length > 1024) {
      return jsonResponse(req, { ok: false, message: "Enter a valid email address and password." }, 400);
    }

    const ipAddress = req.headers.get("cf-connecting-ip")?.trim()
      || req.headers.get("x-forwarded-for")?.split(",").pop()?.trim()
      || "";
    if (!ipAddress) {
      return jsonResponse(req, {
        ok: false,
        message: "Could not verify your network address. Please try again.",
      }, 503);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      console.error("Password login function is missing Supabase configuration.");
      return jsonResponse(req, { ok: false, message: "Sign-in is temporarily unavailable." }, 503);
    }

    const [emailKey, ipKey] = await Promise.all([
      hashIdentifier(email, serviceRoleKey),
      hashIdentifier(ipAddress, serviceRoleKey),
    ]);

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: lockedUntil, error: lockoutError } = await adminClient.rpc(
      "password_login_lockout_until",
      { p_email_key: emailKey, p_ip_key: ipKey },
    );
    if (lockoutError) {
      console.error("Could not check password login lockout:", lockoutError.message);
      return jsonResponse(req, { ok: false, message: "Sign-in is temporarily unavailable." }, 503);
    }

    if (typeof lockedUntil === "string" && Date.parse(lockedUntil) > Date.now()) {
      const minutes = Math.max(1, Math.ceil((Date.parse(lockedUntil) - Date.now()) / 60_000));
      return jsonResponse(req, {
        ok: false,
        code: "locked",
        message: `Too many incorrect attempts. Try again in ${minutes} minutes.`,
      });
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const { data, error: authError } = await authClient.auth.signInWithPassword({ email, password });

    if (authError) {
      if (authError.code === "invalid_credentials" || authError.message === "Invalid login credentials") {
        const { data: failureData, error: failureError } = await adminClient.rpc(
          "record_password_login_failure",
          { p_email_key: emailKey, p_ip_key: ipKey },
        );
        if (failureError) {
          console.error("Could not record failed password login:", failureError.message);
          return jsonResponse(req, { ok: false, message: "Sign-in is temporarily unavailable." }, 503);
        }

        const failure = Array.isArray(failureData) ? failureData[0] : failureData;
        if (failure?.locked_until) {
          return jsonResponse(req, {
            ok: false,
            code: "locked",
            message: "Too many incorrect attempts. Try again in 10 minutes.",
          });
        }

        const attempts = Number(failure?.remaining_attempts);
        const remainingText = Number.isFinite(attempts)
          ? ` ${attempts} ${attempts === 1 ? "attempt" : "attempts"} remaining.`
          : "";
        return jsonResponse(req, {
          ok: false,
          code: "invalid_credentials",
          message: `Incorrect email or password.${remainingText}`,
        });
      }

      if (authError.code === "email_not_confirmed") {
        const { error: resetError } = await adminClient.rpc(
          "clear_password_login_failures",
          { p_email_key: emailKey, p_ip_key: ipKey },
        );
        if (resetError) console.error("Could not clear password attempts:", resetError.message);
        return jsonResponse(req, {
          ok: false,
          code: "email_not_confirmed",
          message: "Email not confirmed. Check your inbox and confirm your account.",
        });
      }

      return jsonResponse(req, {
        ok: false,
        code: "auth_error",
        message: authError.message,
      });
    }

    const { error: resetError } = await adminClient.rpc(
      "clear_password_login_failures",
      { p_email_key: emailKey, p_ip_key: ipKey },
    );
    if (resetError) console.error("Could not clear password attempts after sign-in:", resetError.message);

    return jsonResponse(req, {
      ok: true,
      session: data.session,
    });
  } catch (error: unknown) {
    console.error("Password login failed unexpectedly:", error);
    return jsonResponse(req, { ok: false, message: "Sign-in is temporarily unavailable." }, 500);
  }
});
