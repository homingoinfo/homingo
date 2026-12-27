import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { property } = await req.json();
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");

    if (!GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is not configured in Supabase Edge Function secrets.");
    }

    const prompt = `You are a real estate expert. Write an engaging description of this property in under 100 words. Focus on the provided facts, location benefits, and value proposition. Do not invent amenities or features.

Title: ${property.title}
Location: ${property.location}, ${property.city}
Type: ${property.type}${property.bhk ? ` (${property.bhk}BHK)` : ''}
Bedrooms: ${property.bedrooms}
Bathrooms: ${property.bathrooms}
Area: ${property.sqft} sqft
Price: ₹${property.price.toLocaleString('en-IN')}${property.priceUnit === 'mo' ? '/month' : ''}
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": GEMINI_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 256 },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Gemini API error:", response.status, errorText);
      if (response.status === 429) {
        throw new Error("Gemini free-tier rate limit reached. Please try again later.");
      }
      throw new Error(`Gemini API request failed with status ${response.status}.`);
    }

    const data = await response.json();
    const description = data.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text || "")
      .join("")
      .trim();

    if (!description) throw new Error("Gemini returned an empty property description.");

    return new Response(
      JSON.stringify({
        description,
        generatedImage: null, // Image generation can be added later
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in ai-property-analysis:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
