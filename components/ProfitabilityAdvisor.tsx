
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { analyzeProfitability } from '../services/geminiService';
import type { ProfitabilityResult, UserSettings } from '../types';
import { fetchUserSettings } from '../services/userSettingsService';
import { LoadingSpinner, UploadIcon } from './icons';

export const ProfitabilityAdvisor: React.FC = () => {
    const [image, setImage] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [description, setDescription] = useState<string>('');
    const [userSettings, setUserSettings] = useState<UserSettings | null>(null);
    
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<ProfitabilityResult | null>(null);

    useEffect(() => {
        const loadSettings = async () => {
            const settings = await fetchUserSettings();
            setUserSettings(settings);
        }
        loadSettings();
    }, []);

    const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 4 * 1024 * 1024) { // 4MB limit
                setError("La taille du fichier ne doit pas dépasser 4 Mo.");
                return;
            }
            setImage(file);
            setError(null);
            const reader = new FileReader();
            reader.onloadend = () => {
                setPreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!image || !description || !userSettings) {
            setError("Veuillez remplir la description, téléverser une image et configurer vos paramètres.");
            return;
        }
        setIsLoading(true);
        setError(null);
        setResult(null);
        try {
            const analysisResult = await analyzeProfitability(image, description, userSettings.average_shipping_cost, userSettings.desired_margin);
            setResult(analysisResult);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Une erreur inconnue est survenue.");
        } finally {
            setIsLoading(false);
        }
    };

    const isFormIncomplete = useMemo(() => {
        return !image || !description || isLoading || !userSettings;
    }, [image, description, isLoading, userSettings]);
    
    const formatCurrency = (value: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value);

    return (
        <div className="p-4 md:p-6 grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-7xl mx-auto">
            <div className="flex flex-col space-y-6">
                <h2 className="text-2xl font-bold text-amber-300">Le Conseiller de Rentabilité</h2>
                <p className="text-slate-400">Téléversez une image de l'objet, décrivez-le, et l'IA utilisera vos paramètres globaux pour calculer la rentabilité et l'enchère maximale.</p>
                
                {userSettings && (
                    <div className="bg-slate-800 border border-slate-700 p-4 rounded-lg text-sm">
                        <h4 className="font-semibold text-slate-300 mb-2">Paramètres d'analyse actuels</h4>
                        <div className="flex justify-between text-slate-400">
                           <span>Marge: <strong>{userSettings.desired_margin}%</strong></span>
                           <span>Frais d'envoi: <strong>{formatCurrency(userSettings.average_shipping_cost)}</strong></span>
                           <span>Frais de vente: <strong>{userSettings.auction_fees}%</strong></span>
                        </div>
                        <p className="text-xs text-slate-500 mt-2">Vous pouvez modifier ces valeurs dans l'onglet "Paramètres".</p>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                     <div>
                        <label htmlFor="file-upload" className="block text-sm font-medium text-slate-300 mb-2">Image de l'objet</label>
                        <div className="mt-2 flex justify-center rounded-lg border border-dashed border-slate-600 px-6 py-10 hover:border-amber-400 transition-colors">
                            <div className="text-center">
                                {preview ? (
                                    <img src={preview} alt="Aperçu" className="mx-auto h-40 w-auto rounded-md" />
                                ) : (
                                    <UploadIcon className="mx-auto h-12 w-12 text-slate-500" />
                                )}
                                <div className="mt-4 flex text-sm leading-6 text-slate-400">
                                    <label htmlFor="file-upload" className="relative cursor-pointer rounded-md font-semibold text-amber-400 focus-within:outline-none focus-within:ring-2 focus-within:ring-amber-500 focus-within:ring-offset-2 focus-within:ring-offset-slate-800 hover:text-amber-300">
                                        <span>Téléverser un fichier</span>
                                        <input id="file-upload" name="file-upload" type="file" className="sr-only" accept="image/png, image/jpeg, image/webp" onChange={handleFileChange}/>
                                    </label>
                                    <p className="pl-1">ou glissez-déposez</p>
                                </div>
                                <p className="text-xs leading-5 text-slate-500">PNG, JPG, WEBP jusqu'à 4Mo</p>
                            </div>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="description" className="block text-sm font-medium text-slate-300">Description</label>
                        <textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className="mt-1 block w-full bg-slate-800 border-slate-600 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500 sm:text-sm placeholder-slate-500" placeholder="Ex: Commode style Louis XV en marqueterie, bon état général..."></textarea>
                    </div>
                    
                    <button type="submit" disabled={isFormIncomplete} className="inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-slate-900 bg-amber-400 hover:bg-amber-500 disabled:bg-slate-600 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 focus:ring-offset-slate-900">
                        {isLoading ? <LoadingSpinner className="w-5 h-5"/> : 'Analyser la Rentabilité'}
                    </button>
                    {error && <p className="text-red-400 text-sm">{error}</p>}
                </form>
            </div>
            <div className="bg-slate-800 rounded-lg p-6 flex items-center justify-center">
                {isLoading ? (
                    <div className="text-center">
                        <LoadingSpinner className="w-12 h-12 text-amber-400 mx-auto" />
                        <p className="mt-4 text-slate-400">Analyse en cours... L'IA recherche les meilleures informations pour vous.</p>
                    </div>
                ) : result && userSettings ? (
                    <div className="w-full space-y-4 animate-fade-in-up">
                        <h3 className="text-xl font-bold text-amber-300">Résultats de l'analyse</h3>
                        <div className="bg-slate-700/50 p-4 rounded-lg">
                            <p className="text-sm text-slate-400">Prix de revente estimé</p>
                            <p className="text-2xl font-bold text-white">{formatCurrency(result.estimatedResalePrice)}</p>
                        </div>
                        <div className="bg-amber-400/10 border border-amber-400/50 p-4 rounded-lg">
                            <p className="text-sm text-amber-300">Enchère maximale recommandée</p>
                            <p className="text-3xl font-bold text-amber-300">{formatCurrency(result.recommendedMaxBid)}</p>
                        </div>
                         <div className="bg-slate-700/50 p-4 rounded-lg">
                             <p className="font-semibold text-slate-300 mb-2">Paramètres de calcul</p>
                            <div className="flex justify-between text-sm text-slate-400">
                                <span>Frais d'envoi: <strong>{formatCurrency(userSettings.average_shipping_cost)}</strong></span>
                                <span>Marge souhaitée: <strong>{userSettings.desired_margin}%</strong></span>
                            </div>
                        </div>
                        <div>
                            <p className="font-semibold text-slate-300">Raisonnement de l'IA</p>
                            <p className="text-sm text-slate-400 whitespace-pre-wrap">{result.reasoning}</p>
                        </div>
                         {result.sources && result.sources.length > 0 && (
                            <div>
                                <p className="font-semibold text-slate-300">Sources</p>
                                <ul className="list-disc list-inside space-y-1 text-sm">
                                    {result.sources.map((source, index) => source.web && (
                                        <li key={index}>
                                            <a href={source.web.uri} target="_blank" rel="noopener noreferrer" className="text-amber-400 hover:underline">
                                                {source.web.title || source.web.uri}
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="text-center text-slate-500">
                        <p>Les résultats de l'analyse s'afficheront ici.</p>
                    </div>
                )}
            </div>
        </div>
    );
};