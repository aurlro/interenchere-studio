
import React, { useState } from 'react';
import { supabase } from '../services/supabaseClient';
import { LoadingSpinner, SparklesIcon } from './icons';

export const Auth: React.FC = () => {
    const [isSignUp, setIsSignUp] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);

    const handleAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        setMessage(null);

        try {
            if (isSignUp) {
                const { error } = await supabase.auth.signUp({ email, password });
                if (error) throw error;
                setMessage('Vérifiez votre e-mail pour le lien de confirmation !');
            } else {
                const { error } = await supabase.auth.signInWithPassword({ email, password });
                if (error) throw error;
                // La redirection est gérée par le listener onAuthStateChange dans App.tsx
            }
        } catch (err: any) {
            setError(err.error_description || err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-slate-900">
            <div className="w-full max-w-md p-8 space-y-6 bg-slate-800 rounded-lg shadow-lg animate-fade-in-up">
                <div className="text-center">
                    <SparklesIcon className="w-12 h-12 mx-auto text-amber-300"/>
                    <h1 className="mt-4 text-3xl font-bold text-white">Assistant Enchères IA</h1>
                    <p className="mt-2 text-slate-400">{isSignUp ? 'Créez un compte pour commencer' : 'Connectez-vous à votre compte'}</p>
                </div>
                <form className="space-y-6" onSubmit={handleAuth}>
                    <div>
                        <label htmlFor="email" className="block text-sm font-medium text-slate-300">
                            Adresse e-mail
                        </label>
                        <input
                            id="email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="mt-1 block w-full bg-slate-700 border-slate-600 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500 sm:text-sm placeholder-slate-500"
                        />
                    </div>
                    <div>
                        <label htmlFor="password" className="block text-sm font-medium text-slate-300">
                            Mot de passe
                        </label>
                        <input
                            id="password"
                            name="password"
                            type="password"
                            autoComplete="current-password"
                            required
                            minLength={6}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="mt-1 block w-full bg-slate-700 border-slate-600 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500 sm:text-sm placeholder-slate-500"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-slate-900 bg-amber-400 hover:bg-amber-500 disabled:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 focus:ring-offset-slate-900"
                    >
                        {loading ? <LoadingSpinner /> : (isSignUp ? "S'inscrire" : "Se connecter")}
                    </button>
                    {error && <p className="text-center text-red-400 text-sm">{error}</p>}
                    {message && <p className="text-center text-green-400 text-sm">{message}</p>}
                </form>
                <p className="text-center text-sm text-slate-400">
                    {isSignUp ? 'Vous avez déjà un compte ?' : "Vous n'avez pas de compte ?"}
                    <button onClick={() => { setIsSignUp(!isSignUp); setError(null); setMessage(null); }} className="ml-2 font-medium text-amber-400 hover:text-amber-300">
                        {isSignUp ? 'Se connecter' : "S'inscrire"}
                    </button>
                </p>
            </div>
        </div>
    );
};