import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, isLoggedIn, userEmail } = await req.json();
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    // Initialize Supabase client to search properties
    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

    // Extract search criteria from user messages
    const userMessages = messages.filter((m: { role: string }) => m.role === 'user');
    const allUserText = userMessages.map((m: { content: string }) => m.content).join(' ');
    const lastUserMessage = userMessages[userMessages.length - 1]?.content?.toLowerCase() || '';
    
    // Extract lead information from conversation
    let leadInfo = {
      name: '',
      phone: '',
      email: '',
      requirement: '',
    };

    // Try to extract name (look for patterns like "my name is X" or "I am X")
    const nameMatch = allUserText.match(/(?:my name is|i am|i'm|name[:\s]+)[\s]*([a-zA-Z]+(?:\s+[a-zA-Z]+)?)/i);
    if (nameMatch) leadInfo.name = nameMatch[1].trim();

    // Try to extract phone (10-digit number)
    const phoneMatch = allUserText.match(/\b(\d{10})\b/);
    if (phoneMatch) leadInfo.phone = phoneMatch[1];

    // Try to extract email
    const emailMatch = allUserText.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i);
    if (emailMatch) leadInfo.email = emailMatch[1].toLowerCase();

    // Requirement is usually the property-related message
    const requirementPatterns = allUserText.match(/(?:looking for|need|want|require|interested in)[\s:]+([^.!?]+)/i);
    if (requirementPatterns) {
      leadInfo.requirement = requirementPatterns[1].trim();
    } else if (allUserText.match(/\d\s*bhk|pg|flat|apartment|house|room|commercial|office|shop/i)) {
      // Extract the full message that contains property keywords
      leadInfo.requirement = userMessages
        .filter((m: { content: string }) => m.content.match(/\d\s*bhk|pg|flat|apartment|house|room|commercial|office|shop/i))
        .map((m: { content: string }) => m.content)
        .join(', ');
    }

    // Check if we have complete lead info
    const hasCompleteLead = leadInfo.name && leadInfo.phone && leadInfo.email && leadInfo.requirement;

    // Send email if we have complete lead info using Resend API
    if (hasCompleteLead && RESEND_API_KEY) {
      try {
        const emailResponse = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: "Homingo AI <onboarding@resend.dev>",
            to: ["homingo56labs@gmail.com"],
            subject: `New Property Lead from Homingo AI - ${leadInfo.name}`,
            html: `
              <h2>🏠 New Property Lead from Homingo AI</h2>
              <hr />
              <table style="border-collapse: collapse; width: 100%;">
                <tr>
                  <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold;">Name</td>
                  <td style="padding: 10px; border: 1px solid #ddd;">${leadInfo.name}</td>
                </tr>
                <tr>
                  <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold;">Phone</td>
                  <td style="padding: 10px; border: 1px solid #ddd;">${leadInfo.phone}</td>
                </tr>
                <tr>
                  <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold;">Email</td>
                  <td style="padding: 10px; border: 1px solid #ddd;">${leadInfo.email}</td>
                </tr>
                <tr>
                  <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold;">Requirement</td>
                  <td style="padding: 10px; border: 1px solid #ddd;">${leadInfo.requirement}</td>
                </tr>
                <tr>
                  <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold;">User Account</td>
                  <td style="padding: 10px; border: 1px solid #ddd;">${userEmail || 'Not logged in'}</td>
                </tr>
                <tr>
                  <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold;">Timestamp</td>
                  <td style="padding: 10px; border: 1px solid #ddd;">${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
                </tr>
              </table>
              <br />
              <p><em>This lead was collected via Homingo AI chatbot.</em></p>
            `,
          }),
        });

        if (emailResponse.ok) {
          console.log("Lead email sent successfully:", leadInfo);
        } else {
          console.error("Email send failed:", await emailResponse.text());
        }
      } catch (emailError) {
        console.error("Error sending lead email:", emailError);
      }
    }

    // Search for properties in database based on user query
    let propertyResults: any[] = [];
    let searchContext = '';
    
    // Extract BHK type
    const bhkMatch = lastUserMessage.match(/(\d)\s*bhk/i);
    const bhkType = bhkMatch ? parseInt(bhkMatch[1]) : null;
    
    // Extract location keywords
    const locationKeywords = lastUserMessage.split(' ').filter((word: string) => 
      word.length > 3 && !['need', 'want', 'looking', 'for', 'room', 'flat', 'apartment', 'property', 'name', 'phone', 'email', 'contact'].includes(word)
    );

    // Search properties in database
    let query = supabase
      .from('properties')
      .select('*')
      .eq('is_hidden', false)
      .limit(5);

    if (bhkType) {
      query = query.eq('bedrooms', bhkType);
    }

    if (locationKeywords.length > 0) {
      const locationFilter = locationKeywords.map((kw: string) => 
        `area.ilike.%${kw}%,city.ilike.%${kw}%`
      ).join(',');
      query = query.or(locationFilter);
    }

    const { data: properties, error: dbError } = await query;

    if (!dbError && properties && properties.length > 0) {
      propertyResults = properties;
      searchContext = `\n\nI found ${properties.length} matching properties in our database:\n${
        properties.map((p: any, i: number) => 
          `${i + 1}. ${p.title} - ₹${p.rent.toLocaleString('en-IN')}/mo in ${p.area}, ${p.city}${p.bedrooms ? ` (${p.bedrooms}BHK)` : ''}`
        ).join('\n')
      }\n\nUse this information to help the user. If properties match their needs, share these options.`;
    }

    // Build context about collected info
    let collectedInfo = '';
    if (leadInfo.name || leadInfo.phone || leadInfo.email || leadInfo.requirement) {
      collectedInfo = `\n\nINFO COLLECTED SO FAR:
- Name: ${leadInfo.name || 'Not provided yet'}
- Phone: ${leadInfo.phone || 'Not provided yet'}
- Email: ${leadInfo.email || 'Not provided yet'}
- Requirement: ${leadInfo.requirement || 'Not provided yet'}

${hasCompleteLead ? '✅ All required information collected! Lead email has been sent to our team. Thank the user and mention Pro Plan benefits.' : 'Ask for the MISSING information naturally in conversation.'}`;
    }

    const systemPrompt = `You are Homingo AI, a friendly property assistant for Homingo - India's property platform.

${!isLoggedIn ? `IMPORTANT: The user is NOT logged in. Politely remind them to login or signup first to get personalized property recommendations. Be brief but encouraging.` : `The user is logged in. Your goal is to collect their property requirements.

COLLECT THESE DETAILS (one at a time, naturally):
1. **Name** - Their full name
2. **Contact Number** - 10-digit mobile number
3. **Email ID** - Valid email address
4. **Property Requirement** - What they're looking for (BHK type, location, budget)

IMPORTANT RULES:
- Ask for ONE missing piece of information at a time
- Be conversational and friendly
- Keep responses SHORT (2-3 sentences max)
- Use Indian context (INR, Indian cities)
- Once all info is collected, confirm you've noted their requirements
- ALWAYS promote **Homingo Pro Plan** for:
  ⭐ Early access to new listings before others
  ⭐ Priority property matching
  ⭐ Guaranteed response within 24 hours
  ⭐ Dedicated property advisor

${collectedInfo}
${searchContext}`}`;

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errorText = await response.text();
      console.error("OpenAI API error:", response.status, errorText);
      return new Response(JSON.stringify({ error: "AI service error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (error) {
    console.error("Chat error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
