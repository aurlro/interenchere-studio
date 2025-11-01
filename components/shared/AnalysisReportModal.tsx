
import React from 'react';
import type { AuctionAnalysisResult } from '../../types';

const formatCurrency = (value: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value);

const ReportSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="bg-slate-700/50 p-4 rounded-lg">
        <h4 className="text-md font-semibold text-amber-300 mb-2">{title}</h4>
        <div className="text-slate-300 text-sm whitespace-pre-wrap leading-relaxed">{children}</div>
    </div>
);

export const AnalysisReportModal: React.FC<{ result: AuctionAnalysisResult, onClose: () => void }> = ({ result, onClose }) => {
    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 animate-fade-in" onClick={onClose}>
            <div className="bg-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4 animate-zoom-in" onClick={e => e.stopPropagation()}>
                <h3 className="text-xl font-bold text-white mb-2">Rapport d'Analyse</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-slate-900 p-3 rounded-lg">
                        <h4 className="text-sm font-semibold text-slate-400 mb-1">Prix de revente estimé</h4>
                        <p className="text-xl font-bold text-white">{formatCurrency(result.estimatedResalePrice)}</p>
                    </div>
                    <div className="bg-amber-400/10 border border-amber-400/50 p-3 rounded-lg">
                        <h4 className="text-sm font-semibold text-amber-300 mb-1">Enchère max. recommandée</h4>
                        <p className="text-xl font-bold text-amber-300">{formatCurrency(result.recommendedMaxBid)}</p>
                    </div>
                </div>
                <ReportSection title="Résumé de l'objet">{result.itemSummary}</ReportSection>
                <ReportSection title="Prix neuf estimé">{result.newPriceInfo}</ReportSection>
                <ReportSection title="Ventes comparables">{result.comparableSales}</ReportSection>
                <ReportSection title="Raisonnement de l'IA">{result.reasoning}</ReportSection>
                {result.sources && result.sources.length > 0 && (
                    <ReportSection title="Sources Web">
                        <ul className="list-disc list-inside space-y-1">
                            {result.sources.map((source, index) => source.web && (
                                <li key={index}>
                                    <a href={source.web.uri} target="_blank" rel="noopener noreferrer" className="text-amber-400 hover:underline">
                                        {source.web.title || source.web.uri}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </ReportSection>
                )}
                 <button onClick={onClose} className="mt-4 w-full px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-md text-white font-semibold transition-colors">Fermer</button>
            </div>
        </div>
    );
};