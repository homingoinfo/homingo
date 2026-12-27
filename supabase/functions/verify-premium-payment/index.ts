import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.89.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const textEncoder = new TextEncoder();

const toHex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

const generateSignature = async (payload: string, secret: string) => {
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign('HMAC', key, textEncoder.encode(payload));
  return toHex(signature);
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
    const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const RAZORPAY_KEY_SECRET = Deno.env.get('RAZORPAY_KEY_SECRET')!;
    const authorization = req.headers.get('Authorization');

    if (!authorization) {
      return new Response(JSON.stringify({ error: 'Missing authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { providerOrderId, providerPaymentId, providerSignature } = await req.json();

    if (!providerOrderId || !providerPaymentId || !providerSignature) {
      return new Response(JSON.stringify({ error: 'Missing payment verification payload' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authorization } },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: order, error: orderError } = await adminClient
      .from('premium_orders')
      .select('*')
      .eq('provider_order_id', providerOrderId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (orderError || !order) {
      return new Response(JSON.stringify({ error: 'Premium order not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (order.status === 'paid' && order.expires_at) {
      return new Response(JSON.stringify({ success: true, planId: order.plan_id, expiresAt: order.expires_at }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (order.plan_id !== 'pro') {
      return new Response(JSON.stringify({ error: 'Only Pro plan payments can be verified' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const expectedSignature = await generateSignature(`${providerOrderId}|${providerPaymentId}`, RAZORPAY_KEY_SECRET);

    if (expectedSignature !== providerSignature) {
      return new Response(JSON.stringify({ error: 'Invalid payment signature' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const now = new Date();
    const nowIso = now.toISOString();

    const { data: paidOrder } = await adminClient
      .from('premium_orders')
      .select('expires_at')
      .eq('user_id', user.id)
      .eq('status', 'paid')
      .eq('plan_id', 'pro')
      .gt('expires_at', nowIso)
      .order('expires_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const baseExpiry = paidOrder?.expires_at ? new Date(paidOrder.expires_at) : now;
    const newExpiry = new Date(baseExpiry);
    newExpiry.setDate(newExpiry.getDate() + Number(order.duration_days || 0));
    const expiresAtIso = newExpiry.toISOString();

    const { error: updateError } = await adminClient
      .from('premium_orders')
      .update({
        status: 'paid',
        provider_payment_id: providerPaymentId,
        provider_signature: providerSignature,
        paid_at: nowIso,
        expires_at: expiresAtIso,
      })
      .eq('id', order.id);

    if (updateError) {
      console.error('Failed to update premium order:', updateError);
      return new Response(JSON.stringify({ error: 'Failed to activate premium plan' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    await adminClient.from('user_boosts').insert({
      user_id: user.id,
      expires_at: expiresAtIso,
      boost_type: 'premium_pro',
      source: 'premium_purchase',
      is_active: true,
    });

    return new Response(JSON.stringify({ success: true, planId: order.plan_id, expiresAt: expiresAtIso }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('verify-premium-payment error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
