import React, { useState, useEffect } from 'react';
import { Session } from '@supabase/supabase-js';
import { supabase } from './services/supabaseClient';
import { Auth } from './components/Auth';
import { ProfitabilityAdvisor } from './components/ProfitabilityAdvisor';
import { Chatbot } from './components/Chatbot';
import { AuctionMonitor } from './components/AuctionMonitor';
import { Inbox } from './components/Inbox';
import { Settings } from './components/Settings';
import { HealthCheck } from './components/HealthCheck';
import { SparklesIcon, ChatBubbleIcon, EyeIcon, LogoutIcon, InboxIcon, SettingsIcon, ClipboardDocumentCheckIcon } from './components/icons';

type Tab = 'inbox' | 'monitor' | 'advisor' | 'chatbot' | 'settings' | 'diagnostic';

const TABS: { id: Tab; label: string; icon: React.FC<{className?: string}> }[] = [
    { id: 'inbox', label: 'Boîte de réception', icon: InboxIcon },
    { id: 'monitor', label: 'Veille', icon: EyeIcon },
    { id: 'advisor', label: 'Conseiller', icon: SparklesIcon },
    { id: 'chatbot', label: 'Chatbot', icon: ChatBubbleIcon },
    { id: 'settings', label: 'Paramètres', icon: SettingsIcon },
    { id: 'diagnostic', label: 'Diagnostic', icon: ClipboardDocumentCheckIcon },
];

const App: React.FC = () => {
    const [session, setSession] = useState<Session | null>(null);
    const [activeTab, setActiveTab] = useState<Tab>('inbox');

    useEffect(() => {
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session);
        });

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setSession(session);
        });

        return () => subscription.unsubscribe();
    }, []);

    const renderContent = () => {
        switch (activeTab) {
            case 'inbox':
                return <Inbox />;
            case 'monitor':
                return <AuctionMonitor />;
            case 'advisor':
                return <ProfitabilityAdvisor />;
            case 'chatbot':
                return <Chatbot />;
            case 'settings':
                return <Settings />;
            case 'diagnostic':
                return <HealthCheck />;
            default:
                return null;
        }
    };
    
    const handleLogout = async () => {
        await supabase.auth.signOut();
    };

    if (!session) {
        return <Auth />;
    }
    
    return (
        <div className="flex h-screen bg-slate-900 text-slate-100 font-sans">
            {/* Sidebar */}
            <aside className="w-64 flex-shrink-0 bg-slate-800 p-4 flex flex-col border-r border-slate-700">
                <div>
                    <div className="flex items-center space-x-3 p-2 mb-6 animate-fade-in-up">
                        <SparklesIcon className="w-8 h-8 text-amber-300 flex-shrink-0"/>
                        <h1 className="text-xl font-bold text-white">Assistant IA</h1>
                    </div>

                    <nav className="flex flex-col space-y-2">
                        {TABS.map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                                    activeTab === tab.id
                                        ? 'bg-amber-400/10 text-amber-300'
                                        : 'text-slate-400 hover:bg-slate-700 hover:text-slate-200'
                                }`}
                            >
                                <tab.icon className="mr-3 w-5 h-5 flex-shrink-0" />
                                <span>{tab.label}</span>
                            </button>
                        ))}
                    </nav>
                </div>

                <div className="mt-auto">
                    <button
                        onClick={handleLogout}
                        className="flex items-center w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-colors text-slate-400 hover:bg-slate-700 hover:text-red-400"
                    >
                        <LogoutIcon className="mr-3 w-5 h-5 flex-shrink-0" />
                        <span>Se déconnecter</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto">
                <div key={activeTab} className="py-8 px-4 sm:px-6 lg:px-8 animate-fade-in">
                    {renderContent()}
                </div>
            </main>
        </div>
    );
};

export default App;
