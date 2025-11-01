
import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabaseClient';
import { analyzeAuctionItem } from '../services/geminiService';
import { fetchUserSettings } from '../services/userSettingsService';
import type { MockLot, AnalysisState, AuctionAnalysisResult } from '../types';
import { AnalysisReportModal } from './shared/AnalysisReportModal';
import { LoadingSpinner, InboxIcon } from './icons';

interface InboxData {
    [projectName: string]: MockLot[];
}

const formatCurrency = (value: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value);

export const Inbox: React.FC = () => {
    const [inboxData, setInboxData] = useState<InboxData>({});
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [analysisState, setAnalysisState] = useState<AnalysisState>({});
    const [selectedLotForReport, setSelectedLotForReport] = useState<AuctionAnalysisResult | null>(null);

    const fetchInbox = useCallback(async () => {
        setIsLoading(true);
        setError(null);

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            setError("Utilisateur non authentifié.");
            setIsLoading(false);
            return;
        }

        try {
            const { data: finalInboxLots, error: finalFetchError } = await supabase
                .from('found_lots')
                .select(`
                    id,
                    alerts (id, name),
                    lots (id, title, image_url, url)
                `)
                .eq('user_id', user.id)
                .order('created_at', { ascending: false });
                
            if (finalFetchError) throw finalFetchError;

            const groupedData: InboxData = {};
            for (const foundLot of finalInboxLots) {
                const project = (foundLot.alerts as any);
                const lot = (foundLot.lots as any);

                if (project && lot) {
                    const projectName = project.name;
                    if (!groupedData[projectName]) {
                        groupedData[projectName] = [];
                    }
                    groupedData[projectName].push({
                        id: String(lot.id),
                        title: lot.title,
                        imageUrl: lot.image_url,
                        url: lot.url,
                        isMonitored: false,
                    });
                }
            }
            setInboxData(groupedData);

        } catch (err: any) {
            console.error("Erreur lors de la récupération de la boîte de réception:", err);
            setError(err.message || "Une erreur est survenue.");
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchInbox();
    }, [fetchInbox]);

    const handleAnalyze = async (lot: MockLot) => {
        setAnalysisState(prev => ({ ...prev, [lot.id]: { isLoading: true, result: null, error: null } }));
        try {
            const userSettings = await fetchUserSettings();
            const result = await analyzeAuctionItem(lot.url, userSettings);
            setAnalysisState(prev => ({ ...prev, [lot.id]: { isLoading: false, result, error: null } }));
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : "Erreur inconnue";
            setAnalysisState(prev => ({ ...prev, [lot.id]: { isLoading: false, result: null, error: errorMsg } }));
        }
    };

    return (
        <div className="max-w-7xl mx-auto">
            {selectedLotForReport && <AnalysisReportModal result={selectedLotForReport} onClose={() => setSelectedLotForReport(null)} />}
            <div className="text-center mb-8">
                <h2 className="text-3xl font-bold text-amber-300">Boîte de Réception</h2>
                <p className="text-slate-400 mt-2">Tous les nouveaux lots trouvés par votre assistant en arrière-plan apparaissent ici.</p>
            </div>

            {isLoading ? (
                <div className="text-center p-12">
                    <LoadingSpinner className="w-12 h-12 text-amber-400 mx-auto" />
                    <p className="mt-4 text-slate-400">Chargement des lots...</p>
                </div>
            ) : error ? (
                <div className="text-center text-red-400 p-12">
                    <p>Erreur: {error}</p>
                </div>
            ) : Object.keys(inboxData).length === 0 ? (
                <div className="text-center text-slate-500 border-2 border-dashed border-slate-700 rounded-lg p-12">
                    <InboxIcon className="mx-auto h-16 w-16 opacity-50" />
                    <p className="mt-4 text-lg">Votre boîte de réception est vide.</p>
                    <p className="text-sm">Les nouveaux lots trouvés par vos projets s'afficheront ici.</p>
                </div>
            ) : (
                <div className="space-y-8">
                    {Object.entries(inboxData).map(([projectName, lots]) => (
                        <div key={projectName}>
                            <h3 className="text-xl font-semibold text-white mb-4 border-b-2 border-slate-700 pb-2">{projectName}</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {lots.map(lot => {
                                    const analysis = analysisState[lot.id];
                                    const analysisComplete = analysis?.result;
                                    return (
                                        <div key={lot.id} className="bg-slate-800 rounded-lg shadow-lg overflow-hidden flex flex-col">
                                            <img src={lot.imageUrl} alt={lot.title} className="w-full h-40 object-cover"/>
                                            <div className="p-4 flex flex-col flex-grow">
                                                <h4 className="font-bold text-slate-200 flex-grow">{lot.title}</h4>
                                                
                                                {analysisComplete && (
                                                    <div className="mt-4 p-3 bg-slate-700/50 rounded-md text-sm space-y-2">
                                                        <div>
                                                            <span className="text-slate-400">Revente estimée:</span>
                                                            <strong className="ml-2 text-white">{formatCurrency(analysisComplete.estimatedResalePrice)}</strong>
                                                        </div>
                                                        <div>
                                                            <span className="text-slate-400">Enchère max:</span>
                                                            <strong className="ml-2 text-amber-300">{formatCurrency(analysisComplete.recommendedMaxBid)}</strong>
                                                        </div>
                                                    </div>
                                                )}

                                                {analysisComplete ? (
                                                    <button 
                                                        onClick={() => setSelectedLotForReport(analysisComplete)}
                                                        className="w-full mt-4 px-4 py-2 text-sm font-semibold rounded-md transition-colors bg-slate-600 text-white hover:bg-slate-500"
                                                    >
                                                        Voir le Rapport Complet
                                                    </button>
                                                ) : (
                                                    <button 
                                                        onClick={() => handleAnalyze(lot)}
                                                        disabled={analysis?.isLoading}
                                                        className="w-full mt-4 px-4 py-2 text-sm font-semibold rounded-md transition-colors disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed bg-amber-600 text-slate-900 hover:bg-amber-500"
                                                    >
                                                        {analysis?.isLoading ? <LoadingSpinner className="w-5 h-5 mx-auto"/> : 'Analyser le Lot'}
                                                    </button>
                                                )}
                                                {analysis?.error && <p className="text-red-400 text-xs mt-2 text-center">{analysis.error}</p>}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};