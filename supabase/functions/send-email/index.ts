// FIX: Updated the Supabase Edge Function type reference to unpkg.com to fix Deno type resolution errors.
// FIX: The type reference for Supabase Edge Functions was incorrect, causing type errors for Deno globals like `Deno.env`. Updated to a valid URL from esm.sh.
// FIX: Replaced invalid unpkg.com type reference with a working esm.sh URL to resolve Deno type errors.
/// <reference types="https://esm.sh/@supabase/functions-js@2.4.1/src/edge-runtime.d.ts" />
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { corsHeaders } from '../_shared/cors.ts';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');

console.log('Send-email function initializing...');

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { userEmail, projectName, lotTitle, lotUrl, imageUrl } = await req.json();

    if (!userEmail || !projectName || !lotTitle || !lotUrl) {
      throw new Error('Missing required fields for sending email.');
    }

    if (!RESEND_API_KEY) {
      console.error('RESEND_API_KEY is not set. Cannot send email.');
      // Return a success response in dev to not block the cron job, but log the error.
      return new Response(JSON.stringify({ message: "Email sending is disabled. RESEND_API_KEY not found." }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      });
    }

    console.log(`Sending email to ${userEmail} for project "${projectName}"`);

    const emailHtml = `
      <html>
        <body style="font-family: sans-serif; color: #333;">
          <div style="max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
            <h1 style="color: #1E293B;">Nouveau Lot Trouvé !</h1>
            <p>Bonjour,</p>
            <p>Votre assistant IA a trouvé un nouveau lot correspondant à votre projet "<strong>${projectName}</strong>":</p>
            <div style="border-left: 3px solid #FBBF24; padding-left: 15px; margin: 20px 0;">
              <h2 style="margin: 0;">${lotTitle}</h2>
              ${imageUrl ? `<img src="${imageUrl}" alt="${lotTitle}" style="max-width: 100%; height: auto; border-radius: 8px; margin-top: 15px;" />` : ''}
            </div>
            <p>Vous pouvez le consulter directement en cliquant sur le lien ci-dessous :</p>
            <a href="${lotUrl}" style="display: inline-block; padding: 12px 24px; background-color: #FBBF24; color: #1E293B; text-decoration: none; border-radius: 5px; font-weight: bold;">Voir le lot</a>
            <br/>
            <p style="margin-top: 30px;">Bonnes enchères !</p>
            <p style="font-size: 0.9em; color: #777;"><em>L'équipe Assistant Enchères IA</em></p>
          </div>
        </body>
      </html>
    `;

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        // IMPORTANT: Replace with your verified domain in Resend for production.
        from: 'Assistant IA <onboarding@resend.dev>',
        to: userEmail,
        subject: `Nouveau lot trouvé pour votre projet "${projectName}"`,
        html: emailHtml,
      }),
    });

    if (!res.ok) {
        const errorBody = await res.json();
        console.error('Failed to send email:', errorBody);
        throw new Error(`Resend API Error: ${errorBody.message || 'Unknown error'}`);
    }

    const data = await res.json();
    console.log(`Email sent successfully to ${userEmail}. Message ID: ${data.id}`);

    return new Response(JSON.stringify({ message: 'Email sent successfully!', data }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in send-email function:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});