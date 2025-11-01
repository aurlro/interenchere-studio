// FIX: Updated the Supabase Edge Function type reference to unpkg.com to fix Deno type resolution errors.
// FIX: The type reference for Supabase Edge Functions was incorrect, causing type errors for Deno globals. Updated to a valid URL from esm.sh.
// FIX: Replaced invalid unpkg.com type reference with a working esm.sh URL to resolve Deno type errors.
/// <reference types="https://esm.sh/@supabase/functions-js@2.4.1/src/edge-runtime.d.ts" />
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { corsHeaders } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabase-client.ts';
import { refineSearchQuery } from '../_shared/gemini.ts';
import { createLogger } from '../_shared/logger.ts';

const logger = createLogger('scan-alerts');

// La logique est encapsulée dans un handler exportable pour les tests
export async function handler(_req: Request): Promise<Response> {
  try {
    logger.info('Starting scan...');
    // 1. Fetch all alerts from the database.
    const { data: alerts, error: alertsError } = await supabaseAdmin.from('alerts').select('*');
    if (alertsError) throw alertsError;
    if (!alerts || alerts.length === 0) {
      logger.info('No alerts found to process.');
      return new Response(JSON.stringify({ message: 'No alerts found.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      });
    }

    logger.info(`Found ${alerts.length} total alerts.`);

    // 2. Process each alert individually.
    for (const alert of alerts) {
      // 3. Check user's notification settings.
      const { data: settings, error: settingsError } = await supabaseAdmin
        .from('user_settings')
        .select('email_notifications_enabled')
        .eq('user_id', alert.user_id)
        .single();
      
      if (settingsError && settingsError.code !== 'PGRST116') throw settingsError;

      const notificationsEnabled = settings?.email_notifications_enabled ?? true; 

      if (!notificationsEnabled) {
        logger.info(`Notifications disabled for user ${alert.user_id} on alert "${alert.name}". Skipping.`, { alertId: alert.id });
        continue;
      }
      
      // 4. Get user's email securely.
      const { data: { user }, error: userError } = await supabaseAdmin.auth.admin.getUserById(alert.user_id);
      if (userError) {
        logger.error(userError, { userId: alert.user_id, alertId: alert.id, message: `Error fetching user` });
        continue;
      }
      if (!user || !user.email) {
        logger.error(new Error('User or user email not found'), { userId: alert.user_id, alertId: alert.id });
        continue;
      }

      logger.info(`Processing alert: "${alert.name}" for user ${user.email}`, { alertId: alert.id, userId: alert.user_id });

      // 5. Refine search query with Gemini
      const refinedKeywords = await refineSearchQuery(alert.keywords, alert.location);
      
      // 6. Find matching lots
      let query = supabaseAdmin.from('lots').select('id, title, url, image_url');
      const orFilter = refinedKeywords.map(kw => `title.ilike.%${kw}%`).join(',');
      query = query.or(orFilter);
      const { data: lots, error: lotsError } = await query;

      if (lotsError) {
        logger.error(lotsError, { alertId: alert.id, message: `Error searching lots for alert "${alert.name}"` });
        continue;
      }
      if (!lots || lots.length === 0) {
        logger.info(`No lots found for alert "${alert.name}".`, { alertId: alert.id });
        continue;
      }
      
      // 7. Filter out lots that have already been sent to the user for this project
      const lotIds = lots.map(l => l.id);
      const { data: existingFoundLots, error: foundLotsError } = await supabaseAdmin
        .from('found_lots')
        .select('lot_id')
        .eq('user_id', alert.user_id)
        .eq('project_id', alert.id)
        .in('lot_id', lotIds);

      if (foundLotsError) {
        logger.error(foundLotsError, { alertId: alert.id, message: `Error checking existing lots for alert "${alert.name}"` });
        continue;
      }

      const existingLotIds = new Set(existingFoundLots.map(fl => fl.lot_id));
      const newLots = lots.filter(lot => !existingLotIds.has(lot.id));

      if (newLots.length === 0) {
        logger.info(`No new lots for alert "${alert.name}".`, { alertId: alert.id });
        continue;
      }
      
      logger.info(`Found ${newLots.length} new lot(s) for "${alert.name}".`, { alertId: alert.id, count: newLots.length });

      // 8. Record the new found lots in the database
      const newFoundLotsData = newLots.map(lot => ({
        user_id: alert.user_id,
        project_id: alert.id,
        lot_id: lot.id,
      }));
      
      const { error: insertError } = await supabaseAdmin.from('found_lots').insert(newFoundLotsData);
      if (insertError) {
        logger.error(insertError, { alertId: alert.id, message: `Error inserting new found lots for alert "${alert.name}"` });
        continue;
      }

      // 9. Trigger email notifications
      for (const lot of newLots) {
        await supabaseAdmin.functions.invoke('send-email', {
          body: {
            userEmail: user.email,
            projectName: alert.name,
            lotTitle: lot.title,
            lotUrl: lot.url,
            imageUrl: lot.image_url,
          },
        });
      }
    }

    logger.info('Scan completed successfully.');
    return new Response(JSON.stringify({ message: 'Scan completed.' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (error) {
    logger.error(error, { message: 'Critical error during scan execution.' });
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    });
  }
}

// Démarre le serveur uniquement si le script est exécuté directement
if (import.meta.main) {
  serve(handler);
}