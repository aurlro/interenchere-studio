
import React, { useState, useMemo } from 'react';
import { generateImage } from '../services/geminiService';
import { LoadingSpinner, PhotoIcon } from './icons';

const aspectRatios = ["1:1", "16:9", "9:16", "4:3", "3:4"];

export const ImageGenerator: React.FC = () => {
    const [prompt, setPrompt] = useState<string>('');
    const [aspectRatio, setAspectRatio] = useState<string>('1:1');
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [generatedImage, setGeneratedImage] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!prompt) {
            setError("Veuillez entrer une description pour l'image.");
            return;
        }
        setIsLoading(true);
        setError(null);
        setGeneratedImage(null);
        try {
            const imageUrl = await generateImage(prompt, aspectRatio);
            setGeneratedImage(imageUrl);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Une erreur inconnue est survenue lors de la génération de l'image.");
        } finally {
            setIsLoading(false);
        }
    };
    
    const isFormIncomplete = useMemo(() => {
        return !prompt || isLoading;
    }, [prompt, isLoading]);

    return (
        <div className="p-4 md:p-6 grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-7xl mx-auto">
            <div className="flex flex-col space-y-6">
                <h2 className="text-2xl font-bold text-amber-300">Générateur d'Image</h2>
                <p className="text-slate-400">Décrivez un objet que vous recherchez ou souhaitez visualiser. L'IA générera une image haute qualité basée sur votre description.</p>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label htmlFor="img-prompt" className="block text-sm font-medium text-slate-300">Description de l'image</label>
                        <textarea id="img-prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={4} className="mt-1 block w-full bg-slate-800 border-slate-600 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500 sm:text-sm placeholder-slate-500" placeholder="Un vase en porcelaine de Sèvres avec des motifs floraux dorés"></textarea>
                    </div>
                    <div>
                        <label htmlFor="aspect-ratio" className="block text-sm font-medium text-slate-300">Format de l'image</label>
                        <select id="aspect-ratio" value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value)} className="mt-1 block w-full bg-slate-800 border-slate-600 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500 sm:text-sm">
                            {aspectRatios.map(ar => <option key={ar} value={ar}>{ar}</option>)}
                        </select>
                    </div>
                    <button type="submit" disabled={isFormIncomplete} className="inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-slate-900 bg-amber-400 hover:bg-amber-500 disabled:bg-slate-600 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 focus:ring-offset-slate-900">
                        {isLoading ? <LoadingSpinner className="w-5 h-5"/> : 'Générer l'Image'}
                    </button>
                    {error && <p className="text-red-400 text-sm">{error}</p>}
                </form>
            </div>
            <div className="bg-slate-800 rounded-lg p-6 flex items-center justify-center min-h-[400px]">
                {isLoading ? (
                    <div className="text-center">
                        <LoadingSpinner className="w-12 h-12 text-amber-400 mx-auto" />
                        <p className="mt-4 text-slate-400">Génération de l'image en cours...</p>
                    </div>
                ) : generatedImage ? (
                    <img src={generatedImage} alt={prompt} className="max-w-full max-h-full rounded-md object-contain animate-zoom-in" />
                ) : (
                    <div className="text-center text-slate-500">
                        <PhotoIcon className="mx-auto h-12 w-12" />
                        <p className="mt-2">L'image générée s'affichera ici.</p>
                    </div>
                )}
            </div>
        </div>
    );
};