import React, { useState, useEffect, useMemo } from 'react';
import { analyzeAuctionItem, refineSearchQuery } from '../services/geminiService';
import { supabase } from '../services/supabaseClient';
import { fetchUserSettings } from '../services/userSettingsService';
import type { AuctionAnalysisResult, WatchProject, MockLot, AnalysisState, UserSettings } from '../types';
import { LoadingSpinner, EyeIcon, TrashIcon, CheckCircleIcon, XCircleIcon, ExclamationTriangleIcon } from './icons';
import { AnalysisReportModal } from './shared/AnalysisReportModal';
import { useNotifications } from '../contexts/NotificationContext';


const CATEGORIES = ["Art & Antiquités", "Mobilier & Objets d'art", "Bijoux & Montres", "Véhicules", "Vins & Spiritueux", "Mode & Maroquinerie", "Biens d'équipement"];

// --- Service de données ---
export const fetchMatchingLots = async (project: WatchProject): Promise<MockLot[]> => {
    console.log("Recherche en base de données pour le projet:", project);
    
    const refinedKeywords = await refineSearchQuery(project.keywords, project.location);
    console.log("Mots-clés affinés par l'IA:", refinedKeywords);

    let query = supabase.from('lots').select('*');

    const orFilter = refinedKeywords.map(kw => `title.ilike.%${kw}%`).join(',');
    query = query.or(orFilter);

    if (project.location) {
        query = query.ilike('title', `%${project.location}%`);
    }

    const { data, error } = await query;
   
    if (error) {
        console.error("Erreur lors de la recherche de lots:", error);
        throw new Error("Impossible de rechercher les lots dans la base de données.");
    }

    return (data || []).map(lot => ({
        id: String(lot.id),
        title: lot.title,
        imageUrl: lot.image_url,
        url: lot.url,
        isMonitored: false,
        currentPrice: lot.current_price,
    }));
};
// --- Fin du service de données ---

const formatCurrency = (value: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value);

export const AuctionMonitor: React.FC = () => {
    const [projects, setProjects] = useState<WatchProject[]>([]);
    const [newProject, setNewProject] = useState({ name: '', keywords: '', location: '', category: CATEGORIES[0] });
    const [isFormVisible, setIsFormVisible] = useState(false);
    
    const [currentResults, setCurrentResults] = useState<MockLot[]>([]);
    const [activeProjectName, setActiveProjectName] = useState<string | null>(null);
    const [isSearching, setIsSearching] = useState(false);
    const [searchError, setSearchError] = useState<string | null>(null);
    
    const [analysisState, setAnalysisState] = useState<AnalysisState>({});
    const [selectedLotForReport, setSelectedLotForReport] = useState<AuctionAnalysisResult | null>(null);
    const [sortOrder, setSortOrder] = useState<string>('default');
    const { addNotification } = useNotifications();
    const [projectToDelete, setProjectToDelete] = useState<WatchProject | null>(null);


    useEffect(() => {
        const fetchProjects = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { data, error } = await supabase
                .from('alerts')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false });

            if (error) {
                console.error("Erreur lors de la récupération des projets:", error.message);
                addNotification("Impossible de charger vos projets.", "error");
            } else {
                setProjects(data || []);
            }
        };

        fetchProjects();
    }, [addNotification]);

    const handleAddProject = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newProject.name.trim() || !newProject.keywords.trim()) return;

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            addNotification("Vous devez être connecté pour créer un projet.", "error");
            return;
        }

        const { data, error } = await supabase
            .from('alerts')
            .insert([{ 
                name: newProject.name,
                keywords: newProject.keywords, 
                location: newProject.location, 
                category: newProject.category,
                user_id: user.id
            }])
            .select()
            .single();

        if (error) {
            addNotification(`La création du projet a échoué: ${error.message}`, "error");
        } else if (data) {
            setProjects(prev => [data, ...prev]);
            setNewProject({ name: '', keywords: '', location: '', category: CATEGORIES[0] });
            setIsFormVisible(false);
            addNotification(`Projet "${data.name}" créé avec succès.`, "success");
        }
    };

    const handleConfirmDelete = async () => {
        if (!projectToDelete) return;

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { error } = await supabase.from('alerts').delete().match({ id: projectToDelete.id, user_id: user.id });

        if (error) {
            addNotification(`La suppression du projet a échoué: ${error.message}`, 'error');
        } else {
            setProjects(projects.filter(p => p.id !== projectToDelete.id));
            addNotification(`Le projet "${projectToDelete.name}" a été supprimé.`, 'success');
        }
        setProjectToDelete(null);
    };

    const handleRunSearch = async (project: WatchProject) => {
        setIsSearching(true);
        setCurrentResults([]);
        setSearchError(null);
        setActiveProjectName(project.name);
        setAnalysisState({});
        setSortOrder('default');
        try {
            const lots = await fetchMatchingLots(project);
            setCurrentResults(lots);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "Une erreur inconnue est survenue.";
            setSearchError(errorMessage);
            console.error(error);
        } finally {
            setIsSearching(false);
        }
    };
    
    const handleToggleMonitor = (lotId: string) => {
        setCurrentResults(prev => prev.map(lot => 
            lot.id === lotId ? { ...lot, isMonitored: !lot.isMonitored } : lot
        ));
    };
    
    const handleAnalyze = async (lot: MockLot) => {
        setAnalysisState(prev => ({ ...prev, [lot.id]: { isLoading: true, result: null, error: null } }));
        try {
            const userSettings: UserSettings = await fetchUserSettings();
            const result = await analyzeAuctionItem(lot.url, userSettings);
            setAnalysisState(prev => ({ ...prev, [lot.id]: { isLoading: false, result, error: null } }));

            // --- Logique de Notification ---
            if (lot.isMonitored && typeof lot.currentPrice === 'number' && result.recommendedMaxBid < lot.currentPrice) {
                const message = `Alerte Prix: Le prix actuel (${formatCurrency(lot.currentPrice)}) pour "${lot.title}" dépasse votre enchère max. recommandée (${formatCurrency(result.recommendedMaxBid)}).`;
                addNotification(message, 'warning');
            }
            // --- Fin de la Logique de Notification ---

        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : "Erreur inconnue";
            setAnalysisState(prev => ({ ...prev, [lot.id]: { isLoading: false, result: null, error: errorMsg } }));
        }
    };

    const sortedResults = useMemo(() => {
        const sorted = [...currentResults];
        if (sortOrder === 'default') {
            return sorted;
        }

        const getPrice = (lotId: string): number | null => analysisState[lotId]?.result?.recommendedMaxBid ?? null;

        sorted.sort((a, b) => {
            const priceA = getPrice(a.id);
            const priceB = getPrice(b.id);

            const aHasPrice = priceA !== null;
            const bHasPrice = priceB !== null;

            if (aHasPrice && !bHasPrice) return -1;
            if (!aHasPrice && bHasPrice) return 1;
            if (!aHasPrice && !bHasPrice) return 0;
            
            if (priceA !== null && priceB !== null) {
                if (priceA < priceB) return sortOrder === 'asc' ? -1 : 1;
                if (priceA > priceB) return sortOrder === 'asc' ? 1 : -1;
            }
            return 0;
        });

        return sorted;
    }, [currentResults, analysisState, sortOrder]);

    const renderResults = () => {
        if (isSearching) {
            return <div className="text-center p-12"><LoadingSpinner className="w-12 h-12 text-amber-400 mx-auto" /><p className="mt-4 text-slate-400">Recherche des lots correspondants...</p></div>;
        }

        if (searchError) {
             return (
                <div className="text-center text-red-400 border-2 border-dashed border-red-500/50 bg-red-500/10 rounded-lg p-12">
                    <ExclamationTriangleIcon className="mx-auto h-12 w-12 opacity-80" />
                    <p className="mt-4 text-lg font-semibold">Erreur lors de la recherche</p>
                    <p className="text-sm">{searchError}</p>
                </div>
            );
        }

        if (!activeProjectName) {
            return (
                 <div className="text-center text-slate-500 border-2 border-dashed border-slate-700 rounded-lg p-12">
                    <EyeIcon className="mx-auto h-16 w-16 opacity-50" />
                    <p className="mt-4 text-lg">Lancez une recherche depuis l'un de vos projets pour voir les résultats ici.</p>
                </div>
            );
        }
        
        if (currentResults.length === 0) {
            return (
                <div className="text-center text-slate-500 border-2 border-dashed border-slate-700 rounded-lg p-12">
                    <p className="mt-4 text-lg">Aucun lot trouvé pour le projet "{activeProjectName}".</p>
                </div>
            );
        }

        return (
            <>
                <div className="flex flex-wrap justify-between items-center gap-4 mb-4">
                    <h3 className="text-xl font-semibold text-white">Résultats pour "{activeProjectName}"</h3>
                    <div className="flex items-center">
                        <label htmlFor="sort-order" className="text-sm text-slate-400 mr-2">Trier par :</label>
                        <select
                            id="sort-order"
                            value={sortOrder}
                            onChange={(e) => setSortOrder(e.target.value)}
                            className="bg-slate-700 border-slate-600 rounded-md p-2 text-sm focus:ring-amber-500 focus:border-amber-500"
                        >
                            <option value="default">Défaut</option>
                            <option value="asc">Prix croissant</option>
                            <option value="desc">Prix décroissant</option>
                        </select>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {sortedResults.map(lot => {
                        const analysis = analysisState[lot.id];
                        const analysisComplete = analysis?.result;
                        const hasCurrentPrice = typeof lot.currentPrice === 'number';
                        let isGoodDeal: boolean | null = null;
                        
                        if (analysisComplete && hasCurrentPrice && lot.currentPrice) {
                            isGoodDeal = analysis.result.recommendedMaxBid >= lot.currentPrice;
                        }

                        return (
                            <div key={lot.id} className={`bg-slate-800 rounded-lg shadow-lg overflow-hidden flex flex-col transition-all duration-200 ${lot.isMonitored ? 'border-2 border-amber-400/70' : 'border-2 border-transparent'}`}>
                                <div className="relative">
                                    <img src={lot.imageUrl} alt={lot.title} className="w-full h-40 object-cover"/>
                                    {isGoodDeal !== null && analysisComplete && lot.currentPrice && (
                                        <div 
                                            className={`absolute top-2 right-2 p-1 bg-slate-900/70 rounded-full ${isGoodDeal ? 'text-green-400' : 'text-red-400'}`}
                                            title={isGoodDeal 
                                                ? `Bonne affaire ! Enchère max. (${formatCurrency(analysisComplete.recommendedMaxBid)}) > Prix actuel (${formatCurrency(lot.currentPrice)})` 
                                                : `Attention. Enchère max. (${formatCurrency(analysisComplete.recommendedMaxBid)}) < Prix actuel (${formatCurrency(lot.currentPrice)})`}
                                        >
                                            {isGoodDeal ? <CheckCircleIcon className="w-6 h-6" /> : <XCircleIcon className="w-6 h-6" />}
                                        </div>
                                    )}
                                </div>
                                <div className="p-4 flex flex-col flex-grow">
                                    <div className="flex-grow">
                                        <h4 className="font-bold text-slate-200 flex items-start gap-2">
                                            {lot.isMonitored && <EyeIcon className="w-5 h-5 text-amber-400 mt-0.5 flex-shrink-0" />}
                                            <span>{lot.title}</span>
                                        </h4>
                                    </div>
                                    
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

                                    <div className="flex items-center justify-between mt-4">
                                        <span className="text-sm text-slate-400">Surveiller</span>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input type="checkbox" checked={lot.isMonitored} onChange={() => handleToggleMonitor(lot.id)} className="sr-only peer" />
                                            <div className="w-11 h-6 bg-slate-600 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                                        </label>
                                    </div>
                                    
                                    {analysisComplete ? (
                                        <button 
                                            onClick={() => setSelectedLotForReport(analysisComplete)}
                                            className="w-full mt-4 px-4 py-2 text-sm font-semibold rounded-md transition-colors bg-amber-600 text-slate-900 hover:bg-amber-500"
                                        >
                                            Voir le Rapport Complet
                                        </button>
                                    ) : (
                                        <button 
                                            onClick={() => handleAnalyze(lot)}
                                            disabled={!lot.isMonitored || analysis?.isLoading}
                                            className="w-full mt-4 px-4 py-2 text-sm font-semibold rounded-md transition-colors disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed bg-slate-600 text-white hover:bg-slate-500"
                                        >
                                            {analysis?.isLoading ? <LoadingSpinner className="w-5 h-5 mx-auto"/> : 'Analyser'}
                                        </button>
                                    )}
                                    {analysis?.error && <p className="text-red-400 text-xs mt-2 text-center">{analysis.error}</p>}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </>
        );
    }


    return (
        <div className="max-w-7xl mx-auto">
            {selectedLotForReport && <AnalysisReportModal result={selectedLotForReport} onClose={() => setSelectedLotForReport(null)} />}
            
            {projectToDelete && (
                <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-slate-800 rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4 animate-zoom-in">
                        <div className="sm:flex sm:items-start">
                            <div className="mx-auto flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-red-900/50 sm:mx-0 sm:h-10 sm:w-10">
                                <ExclamationTriangleIcon className="h-6 w-6 text-red-400" aria-hidden="true" />
                            </div>
                            <div className="mt-3 text-center sm:ml-4 sm:mt-0 sm:text-left">
                                <h3 className="text-lg font-bold leading-6 text-white" id="modal-title">Supprimer le projet</h3>
                                <div className="mt-2">
                                    <p className="text-sm text-slate-400">
                                        Êtes-vous sûr de vouloir supprimer le projet <strong className="font-semibold text-amber-300">"{projectToDelete.name}"</strong>? Cette action est irréversible.
                                    </p>
                                </div>
                            </div>
                        </div>
                        <div className="mt-5 sm:mt-4 sm:flex sm:flex-row-reverse gap-x-3">
                            <button
                                type="button"
                                className="inline-flex w-full justify-center rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-red-500 sm:w-auto"
                                onClick={handleConfirmDelete}
                            >
                                Supprimer
                            </button>
                            <button
                                type="button"
                                className="mt-3 inline-flex w-full justify-center rounded-md bg-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 shadow-sm ring-1 ring-inset ring-slate-600 hover:bg-slate-600 sm:mt-0 sm:w-auto"
                                onClick={() => setProjectToDelete(null)}
                            >
                                Annuler
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="text-center mb-8">
                <h2 className="text-3xl font-bold text-amber-300">Gestion des Projets</h2>
                <p className="text-slate-400 mt-2">Créez et gérez vos projets de surveillance. Lancez une recherche manuelle pour voir les résultats instantanément.</p>
            </div>
            
            <div className="bg-slate-800 rounded-lg p-6 mb-8">
                 <h3 className="text-xl font-semibold text-white mb-4">Mes Projets de Surveillance</h3>
                 <div className="space-y-3 mb-4">
                    {projects.map(project => (
                        <div key={project.id} className="bg-slate-700/50 p-3 rounded-md flex items-center justify-between">
                           <div>
                             <p className="font-bold text-amber-300">{project.name}</p>
                             <p className="text-xs text-slate-400">Mots-clés: {project.keywords} &middot; Lieu: {project.location || 'N/A'}</p>
                           </div>
                           <div className="flex items-center gap-2">
                             <button onClick={() => handleRunSearch(project)} className="px-3 py-1 text-sm bg-amber-500 text-slate-900 font-semibold rounded-md hover:bg-amber-600">Lancer la recherche</button>
                             <button onClick={() => setProjectToDelete(project)} className="p-2 text-slate-400 hover:text-red-400"><TrashIcon className="w-5 h-5"/></button>
                           </div>
                        </div>
                    ))}
                 </div>
                 {isFormVisible ? (
                    <form onSubmit={handleAddProject} className="space-y-4 animate-fade-in">
                        <input type="text" value={newProject.name} onChange={e => setNewProject({...newProject, name: e.target.value})} placeholder="Nom du projet (ex: Montres Omega)" className="w-full bg-slate-700 border-slate-600 rounded-md p-2 focus:ring-amber-500 focus:border-amber-500" required/>
                        <input type="text" value={newProject.keywords} onChange={e => setNewProject({...newProject, keywords: e.target.value})} placeholder="Mots-clés (ex: Omega, Speedmaster)" className="w-full bg-slate-700 border-slate-600 rounded-md p-2 focus:ring-amber-500 focus:border-amber-500" required/>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <input type="text" value={newProject.location} onChange={e => setNewProject({...newProject, location: e.target.value})} placeholder="Localisation (ex: Paris)" className="w-full bg-slate-700 border-slate-600 rounded-md p-2 focus:ring-amber-500 focus:border-amber-500"/>
                            <select value={newProject.category} onChange={e => setNewProject({...newProject, category: e.target.value})} className="w-full bg-slate-700 border-slate-600 rounded-md p-2 focus:ring-amber-500 focus:border-amber-500">
                                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </div>
                        <div className="flex gap-2">
                            <button type="submit" className="px-4 py-2 bg-amber-400 text-slate-900 font-semibold rounded-md hover:bg-amber-500">Créer le projet</button>
                            <button type="button" onClick={() => setIsFormVisible(false)} className="px-4 py-2 bg-slate-600 text-slate-200 font-semibold rounded-md hover:bg-slate-500">Annuler</button>
                        </div>
                    </form>
                 ) : (
                    <button onClick={() => setIsFormVisible(true)} className="w-full text-center py-3 border-2 border-dashed border-slate-600 rounded-lg text-slate-400 hover:border-amber-400 hover:text-amber-400 transition-colors">
                        + Créer un nouveau projet
                    </button>
                 )}
            </div>

            <div>
                {renderResults()}
            </div>
        </div>
    );
};