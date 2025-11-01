
import React, { useState, useCallback, useMemo } from 'react';
import { editImage } from '../services/geminiService';
import { LoadingSpinner, UploadIcon, PhotoIcon } from './icons';

export const ImageEditor: React.FC = () => {
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [originalPreview, setOriginalPreview] = useState<string | null>(null);
    const [editPrompt, setEditPrompt] = useState<string>('');
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [editedImage, setEditedImage] = useState<string | null>(null);

    const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 4 * 1024 * 1024) { // 4MB limit
                setError("La taille du fichier ne doit pas dépasser 4 Mo.");
                return;
            }
            setImageFile(file);
            setError(null);
            setEditedImage(null); // Reset edited image on new upload
            const reader = new FileReader();
            reader.onloadend = () => {
                setOriginalPreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!imageFile || !editPrompt) {
            setError("Veuillez téléverser une image et décrire la modification.");
            return;
        }
        setIsLoading(true);
        setError(null);
        setEditedImage(null);
        try {
            const resultUrl = await editImage(imageFile, editPrompt);
            setEditedImage(resultUrl);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Une erreur inconnue est survenue lors de la modification de l'image.");
        } finally {
            setIsLoading(false);
        }
    };

    const isFormIncomplete = useMemo(() => {
        return !imageFile || !editPrompt || isLoading;
    }, [imageFile, editPrompt, isLoading]);

    return (
        <div className="p-4 md:p-6 max-w-7xl mx-auto">
            <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-amber-300">Éditeur d'Image IA</h2>
                <p className="text-slate-400 mt-2">Téléversez une image et utilisez des instructions simples pour la modifier.</p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-1">
                    <div>
                        <label htmlFor="editor-file-upload" className="block text-sm font-medium text-slate-300 mb-2">1. Téléverser une image</label>
                         <div className="mt-1 flex justify-center rounded-lg border border-dashed border-slate-600 px-6 py-10 hover:border-amber-400 transition-colors">
                            <div className="text-center">
                                {originalPreview ? (
                                    <img src={originalPreview} alt="Aperçu original" className="mx-auto h-24 w-auto rounded-md" />
                                ) : (
                                    <UploadIcon className="mx-auto h-12 w-12 text-slate-500" />
                                )}
                                <div className="mt-4 flex text-sm justify-center">
                                    <label htmlFor="editor-file-upload" className="relative cursor-pointer rounded-md font-semibold text-amber-400 hover:text-amber-300">
                                        <span>Choisir un fichier</span>
                                        <input id="editor-file-upload" type="file" className="sr-only" accept="image/png, image/jpeg, image/webp" onChange={handleFileChange} />
                                    </label>
                                </div>
                                <p className="text-xs text-slate-500">jusqu'à 4Mo</p>
                            </div>
                        </div>
                    </div>
                    <div>
                        <label htmlFor="edit-prompt" className="block text-sm font-medium text-slate-300">2. Décrire la modification</label>
                        <textarea id="edit-prompt" value={editPrompt} onChange={(e) => setEditPrompt(e.target.value)} rows={3} className="mt-1 block w-full bg-slate-800 border-slate-600 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500 sm:text-sm placeholder-slate-500" placeholder="Ex: Ajoute un filtre retro, supprime l'arrière-plan..."></textarea>
                    </div>
                    <button type="submit" disabled={isFormIncomplete} className="w-full inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-slate-900 bg-amber-400 hover:bg-amber-500 disabled:bg-slate-600 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 focus:ring-offset-slate-900">
                        {isLoading ? <LoadingSpinner className="w-5 h-5"/> : 'Modifier l\'Image'}
                    </button>
                    {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
                </form>

                <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-slate-800 rounded-lg p-4 flex flex-col items-center justify-center min-h-[300px]">
                        <h3 className="text-lg font-semibold text-slate-400 mb-2">Originale</h3>
                        {originalPreview ? (
                            <img src={originalPreview} alt="Original" className="max-w-full max-h-full rounded-md object-contain" />
                        ) : (
                            <div className="text-center text-slate-500">
                                <PhotoIcon className="mx-auto h-16 w-16 opacity-50" />
                                <p className="mt-4 text-sm">L'image originale s'affichera ici.</p>
                            </div>
                        )}
                    </div>
                     <div className="bg-slate-800 rounded-lg p-4 flex flex-col items-center justify-center min-h-[300px]">
                        <h3 className="text-lg font-semibold text-slate-400 mb-2">Modifiée</h3>
                        {isLoading ? (
                             <div className="text-center">
                                <LoadingSpinner className="w-12 h-12 text-amber-400 mx-auto" />
                                <p className="mt-4 text-slate-400">Modification en cours...</p>
                            </div>
                        ) : editedImage ? (
                            <img src={editedImage} alt="Edited" className="max-w-full max-h-full rounded-md object-contain animate-zoom-in" />
                        ) : (
                             <p className="text-slate-500 text-center">Le résultat s'affichera ici</p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};