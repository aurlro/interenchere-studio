// FIX: Updated the Supabase Edge Function type reference to unpkg.com to fix Deno type resolution errors.
// FIX: The type reference for Supabase Edge Functions was incorrect, causing type errors for Deno globals like `Deno.env`. Updated to a valid URL from esm.sh.
// FIX: Replaced invalid unpkg.com type reference with a working esm.sh URL to resolve Deno type errors.
/// <reference types="https://esm.sh/@supabase/functions-js@2.4.1/src/edge-runtime.d.ts" />
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { GoogleGenAI } from "https://esm.sh/@google/genai@1.27.0";
import { corsHeaders } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabase-client.ts';

interface HealthCheckResult {
  service: string;
  status: 'OK' | 'KO';
  details: string;
}

serve(async (_req) => {
  if (_req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const results: HealthCheckResult[] = [];

  // 1. Check Supabase Database Connection
  try {
    // A lightweight query to check DB connectivity
    const { error } = await supabaseAdmin.from('alerts').select('id', { count: 'exact', head: true });
    if (error) throw error;
    results.push({ service: 'Base de données Supabase', status: 'OK', details: 'Connexion réussie.' });
  } catch (e) {
    results.push({ service: 'Base de données Supabase', status: 'KO', details: e.message });
  }

  // 2. Check for SERVICE_ROLE_KEY
  if (Deno.env.get('SERVICE_ROLE_KEY')) {
    results.push({ service: 'Variable d\'environnement: SERVICE_ROLE_KEY', status: 'OK', details: 'Configurée.' });
  } else {
    results.push({ service: 'Variable d\'environnement: SERVICE_ROLE_KEY', status: 'KO', details: 'Manquante. Les fonctions Edge ne peuvent pas accéder à la base de données.' });
  }
  
  // 3. Check for GEMINI_API_KEY and test the API
  const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
  if (geminiApiKey) {
    results.push({ service: 'Variable d\'environnement: GEMINI_API_KEY', status: 'OK', details: 'Configurée.' });
    try {
      const ai = new GoogleGenAI({ apiKey: geminiApiKey });
      const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: [{ parts: [{ text: "hello" }] }]
      });
      if (!response.text) {
        throw new Error("La réponse de l'API est vide, vérifiez la validité de la clé.");
      }
      results.push({ service: 'Connectivité API Gemini', status: 'OK', details: 'Réponse de l\'API reçue avec succès.' });
    } catch (e) {
      results.push({ service: 'Connectivité API Gemini', status: 'KO', details: `Échec de la communication avec l'API: ${e.message}` });
    }
  } else {
    results.push({ service: 'Variable d\'environnement: GEMINI_API_KEY', status: 'KO', details: 'Manquante. Les fonctionnalités IA sont désactivées.' });
    results.push({ service: 'Connectivité API Gemini', status: 'KO', details: 'Test ignoré car la clé API est manquante.' });
  }

  // 4. Check for RESEND_API_KEY
  if (Deno.env.get('RESEND_API_KEY')) {
    results.push({ service: 'Variable d\'environnement: RESEND_API_KEY', status: 'OK', details: 'Configurée.' });
  } else {
    results.push({ service: 'Variable d\'environnement: RESEND_API_KEY', status: 'KO', details: 'Manquante. L\'envoi d\'e-mails est désactivé.' });
  }

  return new Response(JSON.stringify({ results }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    status: 200,
  });
});