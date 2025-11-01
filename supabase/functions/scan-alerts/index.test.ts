// FIX: Updated the Supabase Edge Function type reference to unpkg.com to fix Deno type resolution errors.
// FIX: The type reference for Supabase Edge Functions was incorrect, causing type errors for Deno globals like `Deno.test`. Updated to a valid URL from esm.sh.
// FIX: Replaced invalid unpkg.com type reference with a working esm.sh URL to resolve Deno type errors.
/// <reference types="https://esm.sh/@supabase/functions-js@2.4.1/src/edge-runtime.d.ts" />
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { stub } from "https://deno.land/std@0.224.0/testing/mock.ts";
import { handler } from "./index.ts";
import { supabaseAdmin } from '../_shared/supabase-client.ts';
import * as gemini from '../_shared/gemini.ts';

Deno.test("Scan Alerts Function", async (t) => {

  await t.step("should process a new lot and trigger an email", async () => {
    // 1. Préparation des Mocks
    const selectStub = stub(supabaseAdmin, "from", (table: string) => {
        const mockQueryBuilder: any = {
            select: () => mockQueryBuilder,
            eq: () => mockQueryBuilder,
            in: () => mockQueryBuilder,
            single: () => mockQueryBuilder,
            or: () => mockQueryBuilder,
        };

        switch(table) {
            case 'alerts':
                return { ...mockQueryBuilder, select: () => Promise.resolve({ data: [{ id: 1, user_id: 'user-123', name: 'Test Alert', keywords: 'test', location: '' }], error: null }) };
            case 'user_settings':
                return { ...mockQueryBuilder, single: () => Promise.resolve({ data: { email_notifications_enabled: true }, error: null }) };
            case 'lots':
                return { ...mockQueryBuilder, or: () => Promise.resolve({ data: [{ id: 101, title: 'New Test Lot', url: 'http://example.com', image_url: 'http://image.com' }], error: null }) };
            case 'found_lots':
                // Simule qu'aucun lot n'a été trouvé précédemment
                return { ...mockQueryBuilder, in: () => Promise.resolve({ data: [], error: null }) };
            default:
                 return { ...mockQueryBuilder, insert: () => Promise.resolve({ error: null }) };
        }
    });

    const getUserByIdStub = stub(supabaseAdmin.auth.admin, "getUserById", () => 
      Promise.resolve({ data: { user: { id: 'user-123', email: 'test@example.com' } }, error: null })
    );

    const invokeStub = stub(supabaseAdmin.functions, "invoke", () => Promise.resolve({ data: null, error: null }));
    
    // On mock la fonction de l'IA pour qu'elle retourne le mot-clé de base
    const refineQueryStub = stub(gemini, "refineSearchQuery", (keywords) => Promise.resolve([keywords]));

    // 2. Exécution du Handler
    const req = new Request('http://localhost/scan-alerts', { method: 'POST' });
    const response = await handler(req);

    // 3. Assertions
    assertEquals(response.status, 200);
    const body = await response.json();
    assertEquals(body.message, "Scan completed.");

    // Vérifie que la fonction d'envoi d'email a bien été appelée
    assertEquals(invokeStub.calls.length, 1);
    assertEquals(invokeStub.calls[0].args[0], 'send-email');
    assertEquals(invokeStub.calls[0].args[1]?.body.lotTitle, 'New Test Lot');

    // 4. Nettoyage des Mocks
    selectStub.restore();
    getUserByIdStub.restore();
    invokeStub.restore();
    refineQueryStub.restore();
  });
});