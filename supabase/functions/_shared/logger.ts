// FIX: Updated the Supabase Edge Function type reference to unpkg.com to fix Deno type resolution errors.
// FIX: The type reference for Supabase Edge Functions was incorrect, causing type errors for Deno globals. Updated to a valid URL from esm.sh.
// FIX: Replaced invalid unpkg.com type reference with a working esm.sh URL to resolve Deno type errors.
/// <reference types="https://esm.sh/@supabase/functions-js@2.4.1/src/edge-runtime.d.ts" />

/**
 * Crée un logger structuré pour une fonction Edge spécifique.
 * Les logs sont formatés en JSON pour une meilleure exploitabilité.
 * @param functionName - Le nom de la fonction où le logger est utilisé.
 */
export const createLogger = (functionName: string) => ({
  /**
   * Enregistre un message d'information.
   * @param message - Le message de log.
   * @param data - Un objet optionnel contenant des données contextuelles.
   */
  info: (message: string, data?: object) => {
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'INFO',
      function: functionName,
      message,
      ...data,
    }));
  },
  /**
   * Enregistre une erreur.
   * @param error - L'objet Error.
   * @param data - Un objet optionnel contenant des données contextuelles.
   */
  error: (error: Error, data?: object) => {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'ERROR',
      function: functionName,
      message: error.message,
      stack: error.stack,
      ...data,
    }));
  },
});