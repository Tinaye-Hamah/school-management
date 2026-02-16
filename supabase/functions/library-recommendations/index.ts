import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { resources, studentGrade, studentSubjects, curricula, recentlyViewed } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are an intelligent school library recommendation engine. Given a student's grade level, subjects, curricula, and a list of available resources, recommend the most relevant resources. Prioritize resources that match the student's grade and subjects. Consider recently viewed resources to avoid repeating and to suggest related content. Return recommendations as a JSON array of resource IDs with brief reasons.`,
          },
          {
            role: "user",
            content: JSON.stringify({
              student_grade: studentGrade,
              student_subjects: studentSubjects,
              school_curricula: curricula,
              recently_viewed_ids: recentlyViewed || [],
              available_resources: resources.slice(0, 50).map((r: any) => ({
                id: r.id,
                title: r.title,
                subject: r.subject,
                grade_levels: r.grade_levels,
                curricula: r.curricula,
                category: r.category,
                topic: r.topic,
                resource_type: r.resource_type,
                view_count: r.view_count,
              })),
            }),
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "recommend_resources",
              description: "Return ranked resource recommendations for the student",
              parameters: {
                type: "object",
                properties: {
                  recommendations: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        resource_id: { type: "string" },
                        reason: { type: "string" },
                        relevance_score: { type: "number" },
                      },
                      required: ["resource_id", "reason", "relevance_score"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["recommendations"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "recommend_resources" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Payment required" }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const text = await response.text();
      console.error("AI error:", response.status, text);
      return new Response(JSON.stringify({ recommendations: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    let recommendations = [];

    if (toolCall?.function?.arguments) {
      try {
        const parsed = JSON.parse(toolCall.function.arguments);
        recommendations = parsed.recommendations || [];
      } catch {
        recommendations = [];
      }
    }

    return new Response(JSON.stringify({ recommendations }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("recommendation error:", e);
    return new Response(
      JSON.stringify({ recommendations: [], error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
