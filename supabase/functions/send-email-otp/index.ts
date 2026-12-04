// @ts-ignore Deno resolves this URL import at runtime; TypeScript tooling may not.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Supabase Edge Functions run with the Deno runtime.
declare const Deno: {
  serve(handler: (req: Request) => Response | Promise<Response>): void;
  env: {
    get(name: string): string | undefined;
  };
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { email, mode = "sign-in" } = await req.json();

    if (
      typeof email !== "string" ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      !["sign-in", "sign-up"].includes(mode)
    ) {
      return new Response(
        JSON.stringify({ error: "Enter a valid email address and sign-in mode." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    console.log("Processing email OTP request");

    // Generate 6-digit OTP
    const randomBytes = new Uint32Array(1);
    const otpRange = 900000;
    const maxRandomValue = Math.floor(0x100000000 / otpRange) * otpRange;
    let randomValue: number;
    do {
      crypto.getRandomValues(randomBytes);
      randomValue = randomBytes[0];
    } while (randomValue >= maxRandomValue);
    const otp = String(100000 + (randomValue % otpRange));
    
    // Set expiry to 5 minutes from now
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: existingUsers } = await supabase.auth.admin.listUsers();
    const userExists = Boolean(existingUsers?.users?.some((user) => user.email?.toLowerCase() === normalizedEmail));

    if (mode === "sign-in" && !userExists) {
      return new Response(
        JSON.stringify({ success: false, code: "user_not_found", error: "No account exists with this email. Please sign up first." }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (mode === "sign-up" && userExists) {
      return new Response(
        JSON.stringify({ success: false, code: "account_exists", error: "An account already exists with this email. Please sign in instead." }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Delete any existing OTPs for this email
    await supabase.from("otp_codes").delete().eq("email", normalizedEmail).eq("type", "email");

    // Store OTP in database
    const { error: insertError } = await supabase.from("otp_codes").insert({
      email: normalizedEmail,
      code: otp,
      type: "email",
      expires_at: expiresAt,
    });

    if (insertError) {
      console.error("Failed to store OTP:", insertError);
      return new Response(
        JSON.stringify({ error: "Failed to generate OTP" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("OTP generated and stored");

    // Send email via Resend API (more reliable than SMTP in edge functions)
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    
    if (resendApiKey) {
      try {
        const resendResponse = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${resendApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: "Homingo <onboarding@resend.dev>",
            to: [normalizedEmail],
            subject: "Your verification code for Homingo",
            html: `
              <!DOCTYPE html>
              <html>
              <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
              </head>
              <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 20px; background-color: #f4f4f4;">
                <div style="max-width: 400px; margin: 0 auto; background: white; border-radius: 12px; padding: 32px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                  <h1 style="color: #3b6b4f; font-size: 28px; margin: 0 0 8px; text-align: center; font-weight: bold;">Homingo</h1>
                  <p style="color: #666; font-size: 16px; margin: 0 0 24px; text-align: center;">Your verification code is:</p>
                  <div style="background: linear-gradient(135deg, #2a5a3b 0%, #3b6b4f 100%); border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px;">
                    <span style="font-size: 36px; font-weight: bold; letter-spacing: 10px; color: #fff;">${otp}</span>
                  </div>
                  <p style="color: #999; font-size: 14px; margin: 0; text-align: center;">This code expires in 5 minutes.</p>
                  <p style="color: #999; font-size: 12px; margin: 16px 0 0; text-align: center;">If you didn't request this code, please ignore this email.</p>
                </div>
              </body>
              </html>
            `,
          }),
        });

        const resendData = await resendResponse.json();
        
        if (resendResponse.ok) {
          console.log("Email OTP sent successfully via Resend");
          return new Response(
            JSON.stringify({ 
              success: true, 
              message: "OTP sent to your email"
            }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        } else {
          console.error("Resend API error:", resendData);
          console.error("Resend API error:", resendData);
          return new Response(
            JSON.stringify({ 
              success: false, 
              error: "Failed to send verification code. Please try again."
            }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      } catch (resendError) {
        console.error("Resend error:", resendError);
        return new Response(
            JSON.stringify({ 
              success: false, 
              error: "Email service unavailable. Please try again later."
            }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
      }
    }

    // If no Resend API key, fail securely
    console.error("No Resend API key configured - OTP cannot be delivered");
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: "Email service unavailable. Please try again later."
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: unknown) {
    console.error("Error generating OTP:", error);
    const errorMessage = error instanceof Error ? error.message : "Failed to generate OTP";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
