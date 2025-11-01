import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabaseClient';
import { LoadingSpinner, CheckCircleIcon, XCircleIcon } from './icons';

interface HealthCheckResult {
    service: string;
    status: 'OK' | 'KO';
    details: string;
}

export const HealthCheck: React.FC = () => {
    const [results, setResults] = useState<HealthCheckResult[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const runChecks = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        setResults([]);
        try {
            const { data, error: invokeError } = await supabase.functions.invoke('health-check');
            if (invokeError) throw invokeError;
            if (data.error) throw new Error(data.error);

            setResults(data.results);
        } catch (err: any) {
            setError(err.message || 'Une erreur est survenue lors du diagnostic.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        runChecks();
    }, [runChecks]);

    return (
        <div className="max-w-4xl mx-auto">
            <div className="text-center mb-8">
                <h2 className="text-3xl font-bold text-amber-300">Diagnostic des Services</h2>
                <p className="text-slate-400 mt-2">Vérification en temps réel de l'état de tous les services de l'application.</p>
            </div>

            <div className="bg-slate-800 rounded-lg p-6">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-semibold text-white">Rapport d'état</h3>
                    <button 
                        onClick={runChecks} 
                        disabled={isLoading}
                        className="px-4 py-2 bg-amber-500 text-slate-900 font-semibold rounded-md hover:bg-amber-600 disabled:bg-slate-600 flex items-center gap-2"
                    >
                        {isLoading ? <LoadingSpinner className="w-5 h-5"/> : 'Relancer les tests'}
                    </button>
                </div>

                {isLoading && (
                     <div className="text-center p-12">
                        <LoadingSpinner className="w-10 h-10 text-amber-400 mx-auto" />
                        <p className="mt-4 text-slate-400">Diagnostic en cours...</p>
                    </div>
                )}

                {!isLoading && error && (
                    <div className="text-center text-red-400 bg-red-500/10 border border-red-500/50 rounded-lg p-4">
                        <p className="font-bold">Échec du diagnostic :</p>
                        <p className="text-sm">{error}</p>
                    </div>
                )}

                {!isLoading && !error && (
                    <div className="space-y-3">
                        {results.map((result, index) => (
                            <div key={index} className="bg-slate-700/50 p-4 rounded-md flex items-start">
                                <div className="flex-shrink-0 mr-4 mt-1">
                                    {result.status === 'OK' ? (
                                        <CheckCircleIcon className="w-6 h-6 text-green-400" />
                                    ) : (
                                        <XCircleIcon className="w-6 h-6 text-red-400" />
                                    )}
                                </div>
                                <div>
                                    <p className={`font-bold ${result.status === 'OK' ? 'text-white' : 'text-red-300'}`}>
                                        {result.service}
                                    </p>
                                    <p className="text-sm text-slate-400">{result.details}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};
