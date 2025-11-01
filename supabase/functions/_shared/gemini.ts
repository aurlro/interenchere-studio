// FIX: Updated the Supabase Edge Function type reference to unpkg.com to fix Deno type resolution errors.
// FIX: The type reference for Supabase Edge Functions was incorrect, causing type errors for Deno globals like `Deno.env`. Updated to a valid URL from esm.sh.
// FIX: Replaced invalid unpkg.com type reference with a working esm.sh URL to resolve Deno type errors.
/// <reference types="https://esm.sh/@supabase/functions-js@2.4.1/src/edge-runtime.d.ts" />
import { GoogleGenAI, GenerateContentResponse, Type } from "https://esm.sh/@google/genai@1.27.0";

const API_KEY = Deno.env.get('GEMINI_API_KEY');
if (!API_KEY) {
    throw new Error("Missing GEMINI_API_KEY environment variable");
}
const ai = new GoogleGenAI({ apiKey: API_KEY });

export const refineSearchQuery = async (keywords: string, location: string): Promise<string[]> => {
  try {
    const prompt = `Vous êtes un expert en optimisation de requêtes de recherche pour une base de données de lots d'enchères.
      À partir des mots-clés de l'utilisateur ("${keywords}") et de la localisation ("${location || 'non spécifiée'}"), générez une liste de termes de recherche pertinents et élargis.
      Incluez des synonymes, des variations et les termes les plus importants.
      
      Répondez UNIQUEMENT avec un objet JSON qui respecte le schéma suivant.
      `;
      
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            search_terms: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Une liste de mots-clés de recherche pertinents et étendus."
            },
          },
          required: ["search_terms"],
        },
      },
    });

    const result = JSON.parse(response.text);
    const originalKeywords = keywords.toLowerCase().split(' ').filter(kw => kw);
    
    const combinedKeywords = [...new Set([...originalKeywords, ...(result.search_terms || [])])];
    
    return combinedKeywords.length > 0 ? combinedKeywords : originalKeywords;

  } catch (error) {
    console.error("Erreur lors de l'affinage de la recherche:", error);
    // Fallback to original keywords on error
    return keywords.toLowerCase().split(' ').filter(kw => kw);
  }
};