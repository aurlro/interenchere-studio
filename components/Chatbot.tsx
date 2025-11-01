
import React, { useState, useEffect, useRef } from 'react';
import type { Chat } from '@google/genai';
import { createChat } from '../services/geminiService';
import type { ChatMessage } from '../types';
import { LoadingSpinner } from './icons';

const MarkdownContent: React.FC<{ text: string }> = ({ text }) => {
    // Basic markdown to HTML conversion
    const html = text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') // Bold
        .replace(/\*(.*?)\*/g, '<em>$1</em>'); // Italic

    return (
        <div className="text-sm whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: html }} />
    );
};

export const Chatbot: React.FC = () => {
    const [chat, setChat] = useState<Chat | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState<string>('');
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setChat(createChat());
    }, []);
    
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isLoading]);

    const handleSend = async () => {
        if (!input.trim() || !chat || isLoading) return;

        const currentInput = input;
        const userMessage: ChatMessage = { role: 'user', parts: [{ text: input }] };
        setMessages(prev => [...prev, userMessage, { role: 'model', parts: [{ text: ''}] }]);
        setInput('');
        setIsLoading(true);

        try {
            const responseStream = await chat.sendMessageStream({ message: currentInput });

            for await (const chunk of responseStream) {
                const chunkText = chunk.text;
                setMessages(prev => {
                    const newMessages = [...prev];
                    const lastMessage = newMessages[newMessages.length - 1];
                    if (lastMessage && lastMessage.role === 'model') {
                        lastMessage.parts[0].text += chunkText;
                    }
                    return newMessages;
                });
            }
        } catch (error) {
            console.error("Chat error:", error);
            const errorMessage: ChatMessage = { role: 'model', parts: [{ text: "Désolé, une erreur est survenue." }] };
             setMessages(prev => {
                const newMessages = [...prev];
                const lastMessageIndex = newMessages.length - 1;
                if (newMessages[lastMessageIndex] && newMessages[lastMessageIndex].role === 'model') {
                    newMessages[lastMessageIndex] = errorMessage;
                }
                return newMessages;
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="p-4 md:p-6 flex flex-col h-[calc(100vh-150px)] max-w-3xl mx-auto">
            <h2 className="text-2xl font-bold text-amber-300 mb-4 text-center">Chatbot Expert</h2>
            <div className="flex-grow overflow-y-auto bg-slate-800 rounded-lg p-4 space-y-4">
                {messages.map((msg, index) => (
                    <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-chat-bubble-in`}>
                        <div className={`max-w-md p-3 rounded-lg ${msg.role === 'user' ? 'bg-amber-600 text-white' : 'bg-slate-700 text-slate-200'}`}>
                             <MarkdownContent text={msg.parts[0].text} />
                             {msg.role === 'model' && msg.parts[0].text === '' && isLoading && (
                                <span className="animate-pulse">▍</span>
                            )}
                        </div>
                    </div>
                ))}
                <div ref={messagesEndRef} />
            </div>
            <div className="mt-4 flex">
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                    placeholder="Posez une question sur les enchères..."
                    className="flex-grow bg-slate-700 border-slate-600 rounded-l-md shadow-sm focus:ring-amber-500 focus:border-amber-500 sm:text-sm placeholder-slate-400"
                />
                <button
                    onClick={handleSend}
                    disabled={isLoading || !input.trim()}
                    className="px-4 py-2 bg-amber-500 text-slate-900 font-semibold rounded-r-md hover:bg-amber-600 disabled:bg-slate-600"
                >
                    Envoyer
                </button>
            </div>
        </div>
    );
};