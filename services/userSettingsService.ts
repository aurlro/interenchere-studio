
import { supabase } from './supabaseClient';
import type { UserSettings } from '../types';

const DEFAULT_SETTINGS: UserSettings = {
    desired_margin: 45,
    average_shipping_cost: 20,
    auction_fees: 20,
    email_notifications_enabled: true,
};

export const fetchUserSettings = async (): Promise<UserSettings> => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        return DEFAULT_SETTINGS;
    }

    const { data, error } = await supabase
        .from('user_settings')
        .select('desired_margin, average_shipping_cost, auction_fees, email_notifications_enabled')
        .eq('user_id', user.id)
        .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = 'single row not found'
        console.error("Error fetching user settings:", error);
        return DEFAULT_SETTINGS;
    }

    // Merge fetched data with defaults to ensure all keys are present
    return data ? { ...DEFAULT_SETTINGS, ...data } : DEFAULT_SETTINGS;
};