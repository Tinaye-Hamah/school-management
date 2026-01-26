import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SendMessageRequest {
  school_id: string;
  recipients: Array<{
    phone: string;
    name: string;
    student_id?: string;
  }>;
  message: string;
  channel: "sms" | "whatsapp";
  announcement_id?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    
    if (userError || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { school_id, recipients, message, channel, announcement_id }: SendMessageRequest = await req.json();

    if (!school_id || !recipients || recipients.length === 0 || !message) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`Sending ${channel} messages to ${recipients.length} recipients`);

    const results = {
      success: 0,
      failed: 0,
      errors: [] as string[],
    };

    // Log messages to database for tracking
    const smsLogs = recipients.map(recipient => ({
      school_id,
      recipient_phone: recipient.phone,
      recipient_name: recipient.name,
      message,
      announcement_id: announcement_id || null,
      status: "pending",
    }));

    // Insert logs
    const { error: logError } = await supabase
      .from("sms_logs")
      .insert(smsLogs);

    if (logError) {
      console.error("Error logging messages:", logError);
    }

    // In production, you would integrate with SMS/WhatsApp APIs here
    // For now, we'll simulate the send and update logs
    for (const recipient of recipients) {
      try {
        // Simulate API call
        // In production, replace with actual SMS/WhatsApp API integration:
        // - For SMS: Econet SMPP API, NetOne API, or Twilio
        // - For WhatsApp: WhatsApp Business API or 360dialog
        
        const formattedPhone = formatZimbabwePhone(recipient.phone);
        
        if (!formattedPhone) {
          results.failed++;
          results.errors.push(`Invalid phone: ${recipient.phone}`);
          continue;
        }

        // Simulated success - update log status
        await supabase
          .from("sms_logs")
          .update({ 
            status: "sent", 
            sent_at: new Date().toISOString() 
          })
          .eq("school_id", school_id)
          .eq("recipient_phone", recipient.phone)
          .eq("message", message)
          .is("sent_at", null);

        results.success++;
        
        console.log(`Message sent to ${recipient.name} (${formattedPhone}) via ${channel}`);
      } catch (err: any) {
        results.failed++;
        results.errors.push(`${recipient.name}: ${err.message}`);
        
        // Update log with error
        await supabase
          .from("sms_logs")
          .update({ 
            status: "failed",
            error_message: err.message
          })
          .eq("school_id", school_id)
          .eq("recipient_phone", recipient.phone)
          .eq("message", message)
          .is("sent_at", null);
      }
    }

    // Update announcement if provided
    if (announcement_id && results.success > 0) {
      await supabase
        .from("announcements")
        .update({ 
          sms_sent_at: new Date().toISOString(),
          send_sms: true
        })
        .eq("id", announcement_id);
    }

    return new Response(JSON.stringify(results), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("Error in send-parent-message:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function formatZimbabwePhone(phone: string): string | null {
  // Remove spaces and special characters
  let cleaned = phone.replace(/[\s\-\(\)]/g, "");
  
  // Handle different formats
  if (cleaned.startsWith("+263")) {
    return cleaned;
  } else if (cleaned.startsWith("263")) {
    return "+" + cleaned;
  } else if (cleaned.startsWith("0")) {
    return "+263" + cleaned.substring(1);
  } else if (cleaned.match(/^7[1-9]\d{7}$/)) {
    return "+263" + cleaned;
  }
  
  // Validate final format
  if (cleaned.match(/^\+2637[1-9]\d{7}$/)) {
    return cleaned;
  }
  
  return null;
}
