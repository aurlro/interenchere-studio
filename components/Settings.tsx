
import React, { useState, useEffect } from 'react';
import { supabase } from '../services/supabaseClient';
import { fetchUserSettings } from '../services/userSettingsService';
import type { UserSettings } from '../types';
import { LoadingSpinner } from './icons';

export const Settings: React.FC = () => {
    const [settings, setSettings] = useState<UserSettings | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);

    useEffect(() => {
        const loadSettings = async () => {
            setIsLoading(true);
            const userSettings = await fetchUserSettings();
            setSettings(userSettings);
            setIsLoading(false);
        };
        loadSettings();
    }, []);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!settings) return;

        setIsSaving(true);
        setError(null);
        setMessage(null);

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            setError("Vous devez être connecté pour sauvegarder les paramètres.");
            setIsSaving(false);
            return;
        }

        const updates = {
            user_id: user.id,
            desired_margin: settings.desired_margin,
            average_shipping_cost: settings.average_shipping_cost,
            auction_fees: settings.auction_fees,
            email_notifications_enabled: settings.email_notifications_enabled,
            updated_at: new Date(),
        };

        const { error } = await supabase.from('user_settings').upsert(updates);

        if (error) {
            setError(error.message);
            console.error("Erreur lors de la sauvegarde des paramètres:", error);
        } else {
            setMessage("Paramètres sauvegardés avec succès !");
            setTimeout(() => setMessage(null), 3000);
        }
        setIsSaving(false);
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value, type, checked } = e.target;
        if (settings) {
            setSettings({
                ...settings,
                [name]: type === 'checkbox' ? checked : (value === '' ? '' : Number(value)),
            });
        }
    };

    if (isLoading) {
        return <div className="text-center p-12"><LoadingSpinner className="w-12 h-12 text-amber-400 mx-auto" /></div>;
    }
    
    if (!settings) {
         return <div className="text-center text-red-400 p-12">Impossible de charger les paramètres.</div>;
    }

    return (
        <div className="max-w-2xl mx-auto">
            <div className="text-center mb-8">
                <h2 className="text-3xl font-bold text-amber-300">Paramètres</h2>
                <p className="text-slate-400 mt-2">Configurez vos règles de calcul de rentabilité et vos préférences.</p>
            </div>
            <div className="bg-slate-800 rounded-lg p-8">
                <form onSubmit={handleSave} className="space-y-6">
                    <fieldset>
                        <legend className="text-lg font-semibold text-white mb-4">Calcul de Rentabilité</legend>
                        <div className="space-y-4">
                             <div>
                                <label htmlFor="desired_margin" className="block text-sm font-medium text-slate-300">
                                    Marge de profit souhaitée (%)
                                </label>
                                <input
                                    type="number"
                                    id="desired_margin"
                                    name="desired_margin"
                                    value={settings.desired_margin}
                                    onChange={handleInputChange}
                                    min="0"
                                    max="100"
                                    className="mt-1 block w-full bg-slate-700 border-slate-600 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500 sm:text-sm placeholder-slate-500"
                                />
                                <p className="mt-2 text-xs text-slate-500">Le pourcentage de profit que vous visez après la revente.</p>
                            </div>

                            <div>
                                <label htmlFor="average_shipping_cost" className="block text-sm font-medium text-slate-300">
                                    Frais d'envoi moyens estimés (€)
                                </label>
                                <input
                                    type="number"
                                    id="average_shipping_cost"
                                    name="average_shipping_cost"
                                    value={settings.average_shipping_cost}
                                    onChange={handleInputChange}
                                    min="0"
                                    className="mt-1 block w-full bg-slate-700 border-slate-600 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500 sm:text-sm placeholder-slate-500"
                                />
                                 <p className="mt-2 text-xs text-slate-500">Utilisé par le "Conseiller de Rentabilité" pour les objets non listés.</p>
                            </div>

                            <div>
                                <label htmlFor="auction_fees" className="block text-sm font-medium text-slate-300">
                                    Frais de vente en salle (Buyer's Premium en %)
                                </label>
                                <input
                                    type="number"
                                    id="auction_fees"
                                    name="auction_fees"
                                    value={settings.auction_fees}
                                    onChange={handleInputChange}
                                    min="0"
                                    max="100"
                                    className="mt-1 block w-full bg-slate-700 border-slate-600 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500 sm:text-sm placeholder-slate-500"
                                />
                                <p className="mt-2 text-xs text-slate-500">Le pourcentage ajouté au prix marteau, à la charge de l'acheteur (généralement entre 20% et 30%).</p>
                            </div>
                        </div>
                    </fieldset>

                     <fieldset>
                        <legend className="text-lg font-semibold text-white mb-4">Notifications</legend>
                        <div className="flex items-center justify-between bg-slate-700/50 p-4 rounded-lg">
                            <div>
                                <label htmlFor="email_notifications_enabled" className="font-medium text-slate-300">Activer les notifications par e-mail</label>
                                <p className="text-xs text-slate-400">Recevez une alerte lorsqu'un nouveau lot correspondant à vos projets est trouvé.</p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input 
                                    type="checkbox" 
                                    id="email_notifications_enabled"
                                    name="email_notifications_enabled"
                                    checked={settings.email_notifications_enabled}
                                    onChange={handleInputChange} 
                                    className="sr-only peer" 
                                />
                                <div className="w-11 h-6 bg-slate-600 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                            </label>
                        </div>
                    </fieldset>
                    
                    <div>
                         <button type="submit" disabled={isSaving} className="w-full inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-slate-900 bg-amber-400 hover:bg-amber-500 disabled:bg-slate-600 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 focus:ring-offset-slate-900">
                            {isSaving ? <LoadingSpinner className="w-5 h-5"/> : 'Sauvegarder les paramètres'}
                        </button>
                    </div>
                    {error && <p className="text-red-400 text-sm text-center">{error}</p>}
                    {message && <p className="text-green-400 text-sm text-center">{message}</p>}
                </form>
            </div>
        </div>
    );
};