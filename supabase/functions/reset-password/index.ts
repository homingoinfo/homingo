import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { email, otp, newPassword, action } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Action: send-otp - Send OTP for password reset
    if (action === "send-otp") {
      if (!email) {
        return new Response(
          JSON.stringify({ error: "Email is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check if user exists
      const { data: userData, error: userError } = await supabase.auth.admin.listUsers();
      const userExists = userData?.users?.some(u => u.email?.toLowerCase() === email.toLowerCase());

      if (!userExists) {
        return new Response(
          JSON.stringify({ error: "No account found with this email" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Generate 6-digit OTP
      const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes

      // Delete existing OTPs for this email
      await supabase.from("otp_codes").delete().eq("email", email).eq("type", "password_reset");

      // Store OTP
      const { error: insertError } = await supabase.from("otp_codes").insert({
        email,
        code: otpCode,
        type: "password_reset",
        expires_at: expiresAt,
      });

      if (insertError) {
        console.error("Failed to store OTP:", insertError);
        return new Response(
          JSON.stringify({ error: "Failed to generate reset code" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Try to send email via Resend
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
              to: [email],
              subject: "Reset your Homingo password",
              html: `
                <!DOCTYPE html>
                <html>
                <head>
                  <meta charset="utf-8">
                  <meta name="viewport" content="width=device-width, initial-scale=1.0">
                </head>
                <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 20px; background-color: #f4f4f4;">
                  <div style="max-width: 400px; margin: 0 auto; background: white; border-radius: 12px; padding: 32px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                    <h1 style="color: #10b981; font-size: 28px; margin: 0 0 8px; text-align: center; font-weight: bold;">Homingo</h1>
                    <p style="color: #666; font-size: 16px; margin: 0 0 24px; text-align: center;">Your password reset code is:</p>
                    <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px;">
                      <span style="font-size: 36px; font-weight: bold; letter-spacing: 10px; color: #fff;">${otpCode}</span>
                    </div>
                    <p style="color: #999; font-size: 14px; margin: 0; text-align: center;">This code expires in 10 minutes.</p>
                    <p style="color: #999; font-size: 12px; margin: 16px 0 0; text-align: center;">If you didn't request this, please ignore this email.</p>
                  </div>
                </body>
                </html>
              `,
            }),
          });

          if (resendResponse.ok) {
            console.log("Password reset email sent to:", email);
            return new Response(
              JSON.stringify({ success: true, message: "Reset code sent to your email" }),
              { headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
        } catch (e) {
          console.error("Resend error:", e);
        }
      }

      // Fallback: fail securely
      console.error("No email service configured - reset code cannot be delivered");
      return new Response(
        JSON.stringify({ success: false, error: "Email service unavailable. Please try again later." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Action: verify-otp - Verify OTP code
    if (action === "verify-otp") {
      if (!email || !otp) {
        return new Response(
          JSON.stringify({ error: "Email and OTP are required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: otpData, error: otpError } = await supabase
        .from("otp_codes")
        .select("*")
        .eq("email", email)
        .eq("code", otp)
        .eq("type", "password_reset")
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();

      if (otpError || !otpData) {
        return new Response(
          JSON.stringify({ error: "Invalid or expired code" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Mark as verified
      await supabase.from("otp_codes").update({ verified: true }).eq("id", otpData.id);

      return new Response(
        JSON.stringify({ success: true, verified: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Action: reset-password - Update password
    if (action === "reset-password") {
      if (!email || !otp || !newPassword) {
        return new Response(
          JSON.stringify({ error: "Email, OTP, and new password are required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (newPassword.length < 8) {
        return new Response(
          JSON.stringify({ error: "Password must be at least 8 characters" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Verify OTP again
      const { data: otpData, error: otpError } = await supabase
        .from("otp_codes")
        .select("*")
        .eq("email", email)
        .eq("code", otp)
        .eq("type", "password_reset")
        .eq("verified", true)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();

      if (otpError || !otpData) {
        return new Response(
          JSON.stringify({ error: "Invalid or expired reset session" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get user by email
      const { data: userData } = await supabase.auth.admin.listUsers();
      const user = userData?.users?.find(u => u.email?.toLowerCase() === email.toLowerCase());

      if (!user) {
        return new Response(
          JSON.stringify({ error: "User not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Update password
      const { error: updateError } = await supabase.auth.admin.updateUserById(user.id, {
        password: newPassword,
      });

      if (updateError) {
        console.error("Failed to update password:", updateError);
        return new Response(
          JSON.stringify({ error: "Failed to update password" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Delete used OTP
      await supabase.from("otp_codes").delete().eq("id", otpData.id);

      console.log("Password reset successful for:", email);
      return new Response(
        JSON.stringify({ success: true, message: "Password updated successfully" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Invalid action" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: unknown) {
    console.error("Error in reset-password:", error);
    const errorMessage = error instanceof Error ? error.message : "An error occurred";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
