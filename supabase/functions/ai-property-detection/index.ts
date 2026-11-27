import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface PropertyDetection {
  propertyType: string;
  bedrooms: number | null;
  bathrooms: number | null;
  sqft: number | null;
  furnishing: string;
  tenantType: string;
  title: string;
  description: string;
  confidence: number;
}

interface MarketPrice {
  suggestedRent: number;
  minRent: number;
  maxRent: number;
  areaAvgRent: number;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageBase64, city, area } = await req.json();
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");

    if (!GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is not configured in Supabase Edge Function secrets.");
    }

    if (!imageBase64) {
      throw new Error("Image is required");
    }

    console.log("Processing property image for detection...");

    const dataUrlMatch = /^data:(image\/[^;]+);base64,(.+)$/s.exec(imageBase64);
    const imageMimeType = dataUrlMatch?.[1] || "image/jpeg";
    const imageData = dataUrlMatch?.[2] || imageBase64;
    const prompt = `Analyze this real estate image${city ? ` in ${area || 'an area'}, ${city}` : ''}.
Return ONLY valid JSON with this exact structure:
{
  "propertyType": "1bhk|2bhk|3bhk|pg|hotel|commercial|plot",
  "bedrooms": number or null,
  "bathrooms": number or null,
  "sqft": number or null,
  "furnishing": "unfurnished|semi|fully",
  "tenantType": "bachelors|family|anyone",
  "title": "Brief catchy listing title",
  "description": "Two or three sentence property description",
  "confidence": number from 0 to 1
}
Estimate only what is reasonably visible. Do not claim details that cannot be inferred.`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": GEMINI_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              { inline_data: { mime_type: imageMimeType, data: imageData } },
            ],
          }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Gemini API error:", response.status, errorText);
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Gemini free-tier limit reached. Please try again later.", success: false }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 401 || response.status === 403) {
        return new Response(
          JSON.stringify({ error: "Gemini API key is invalid or does not have API access.", success: false }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      throw new Error(`Gemini image analysis failed with status ${response.status}.`);
    }

    const data = await response.json();
    const content = data.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text || "")
      .join("")
      .trim();
    if (!content) throw new Error("Gemini returned an empty image analysis.");

    // Parse the JSON response
    let detection: PropertyDetection;
    try {
      const parsed: unknown = JSON.parse(content);
      if (!parsed || typeof parsed !== "object") throw new Error("Response is not an object.");
      const result = parsed as Record<string, unknown>;
      const propertyTypes = ["1bhk", "2bhk", "3bhk", "pg", "hotel", "commercial", "plot"];
      const propertyType = result.propertyType;
      if (typeof propertyType !== "string" || !propertyTypes.includes(propertyType)) {
        throw new Error("Response contains an invalid property type.");
      }
      if (typeof result.title !== "string" || typeof result.description !== "string") {
        throw new Error("Response is missing a title or description.");
      }

      const numberOrNull = (value: unknown) =>
        typeof value === "number" && Number.isFinite(value) ? value : null;
      const furnishingOptions = ["unfurnished", "semi", "fully"];
      const tenantOptions = ["bachelors", "family", "anyone"];

      detection = {
        propertyType,
        bedrooms: numberOrNull(result.bedrooms),
        bathrooms: numberOrNull(result.bathrooms),
        sqft: numberOrNull(result.sqft),
        furnishing: typeof result.furnishing === "string" && furnishingOptions.includes(result.furnishing)
          ? result.furnishing
          : "semi",
        tenantType: typeof result.tenantType === "string" && tenantOptions.includes(result.tenantType)
          ? result.tenantType
          : "anyone",
        title: result.title,
        description: result.description,
        confidence: typeof result.confidence === "number" && Number.isFinite(result.confidence)
          ? Math.max(0, Math.min(1, result.confidence))
          : 0.5,
      };
    } catch (parseError) {
      console.error("Failed to parse Gemini property analysis:", parseError);
      throw new Error("Gemini returned invalid property analysis. Please try another image.");
    }

    // Get market prices from database
    let marketPrice: MarketPrice | null = null;
    
    if (city && area) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseServiceKey);

      // Try to get market price for this area
      const { data: priceData } = await supabase
        .from("market_prices")
        .select("*")
        .ilike("city", city)
        .ilike("area", `%${area}%`)
        .ilike("property_type", `%${detection.propertyType}%`)
        .limit(1)
        .maybeSingle();

      if (priceData) {
        marketPrice = {
          suggestedRent: priceData.avg_rent,
          minRent: priceData.min_rent || priceData.avg_rent * 0.8,
          maxRent: priceData.max_rent || priceData.avg_rent * 1.2,
          areaAvgRent: priceData.avg_rent,
        };
      } else {
        // Fallback: Get city average
        const { data: cityData } = await supabase
          .from("market_prices")
          .select("avg_rent")
          .ilike("city", city)
          .ilike("property_type", `%${detection.propertyType}%`)
          .limit(10);

        if (cityData && cityData.length > 0) {
          const avgRent = cityData.reduce((sum: number, p: any) => sum + p.avg_rent, 0) / cityData.length;
          marketPrice = {
            suggestedRent: Math.round(avgRent),
            minRent: Math.round(avgRent * 0.8),
            maxRent: Math.round(avgRent * 1.2),
            areaAvgRent: Math.round(avgRent),
          };
        }
      }
    }

    // If no market data, use estimates based on property type
    if (!marketPrice) {
      const baseRents: Record<string, number> = {
        "1bhk": 12000,
        "2bhk": 18000,
        "3bhk": 28000,
        "pg": 8000,
        "hotel": 2500,
        "commercial": 35000,
        "plot": 50000,
      };
      
      const baseRent = baseRents[detection.propertyType] || 15000;
      
      // Adjust for furnishing
      let multiplier = 1.0;
      if (detection.furnishing === "fully") multiplier = 1.3;
      else if (detection.furnishing === "semi") multiplier = 1.15;
      
      const suggestedRent = Math.round(baseRent * multiplier);
      
      marketPrice = {
        suggestedRent,
        minRent: Math.round(suggestedRent * 0.85),
        maxRent: Math.round(suggestedRent * 1.15),
        areaAvgRent: baseRent,
      };
    }

    console.log("Detection complete:", { detection, marketPrice });

    return new Response(
      JSON.stringify({
        detection,
        marketPrice,
        success: true,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in ai-property-detection:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error",
        success: false 
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
