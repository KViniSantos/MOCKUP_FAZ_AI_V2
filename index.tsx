import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, onAuthStateChanged, signOut, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { getFirestore, doc, onSnapshot, collection, query, where, getDocs, setDoc } from 'firebase/firestore';
import * as LucideIcons from 'lucide-react';

// --- CONFIGURAÇÃO INICIAL ---
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

let db, auth;

// --- DADOS MOCKADOS ---
const INITIAL_SERVICES = [
    { id: 1, title: "Eletricista Residencial Pro", provider: "Carlos Silva", email: "carlos.eletro@email.com", phone: "5511999999999", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop", image: "https://placehold.co/800x600/1e3a8a/ffffff?text=Eletricista", gallery: ["https://images.unsplash.com/photo-1621905252507-b35492cc74b4?w=400&q=80"], rating: 4.9, reviews: 128, price: "€ 30", unit: "visita", category: "Elétrica", location: "Lisboa, Centro", desc: "Especialista em quadros de distribuição e reparos urgentes. Atendimento 24h com garantia de 3 meses. Faço instalação de chuveiros, tomadas e ventiladores.", verified: true, imagePrompt: "Foto realista de um eletricista profissional revisando um quadro de fusíveis com luzes LED. Cores azuis e cinzas." },
    { id: 2, title: "Limpeza Pós-Obra Premium", provider: "Maria Limpezas", email: "maria.limp@email.com", phone: "5521988888888", avatar: "https://images.unsplash.com/photo-1494790108755-2616b332e234?w=100&h=100&fit=crop", image: "https://placehold.co/800x600/065f46/ffffff?text=Limpeza", gallery: ["https://images.unsplash.com/photo-1581578731117-10d52187b580?w=400&q=80"], rating: 4.8, reviews: 84, price: "€ 50", unit: "diária", category: "Limpeza", location: "Porto, Boavista", desc: "Equipa especializada em limpeza pesada e pós-obra.", verified: true, imagePrompt: "Foto de estúdio de uma equipe de limpeza sorrindo em um ambiente pós-obra." },
    { id: 3, title: "Montagem de Móveis", provider: "Roberto Souza", email: "beto.montador@email.com", phone: "5531977777777", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop", image: "https://images.unsplash.com/photo-1556228453-efd6c1ff04f6?w=800&q=80", gallery: ["https://images.unsplash.com/photo-1595846519845-68e298c2edd8?w=400&q=80"], rating: 5.0, reviews: 210, price: "€ 20", unit: "hora", category: "Montagem", location: "Coimbra", desc: "Experiência com IKEA e móveis por medida.", verified: false, imagePrompt: "Foto de um carpinteiro montando um armário de cozinha moderno." },
    { id: 4, title: "Canalizador Especialista", provider: "João Paulo", email: "jp.hidra@email.com", phone: "5541966666666", avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop", image: "https://placehold.co/800x600/f59e0b/ffffff?text=Canalizador", gallery: [], rating: 4.7, reviews: 56, price: "€ 25", unit: "visita", category: "Hidráulica", location: "Faro", desc: "Deteção eletrónica de fugas e reparação de infiltrações.", verified: true, imagePrompt: "Foto detalhada e nítida de um encanador inspecionando um cano." },
    { id: 5, title: "Jardinagem e Paisagismo", provider: "Green Life", email: "contato@greenlife.com", phone: "5561955555555", avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100&h=100&fit=crop", image: "https://placehold.co/800x600/10b981/ffffff?text=Jardinagem", gallery: [], rating: 4.9, reviews: 42, price: "€ 40", unit: "serviço", category: "Jardinagem", location: "Sintra", desc: "Poda, plantio e manutenção de jardins verticais.", verified: true, imagePrompt: "Foto vibrante de um jardim vertical bem cuidado." },
];

const CHAT_CONTACTS = [
    { id: 1, name: "Maria Limpezas", lastMessage: "Confirmado! Chego às 10h amanhã.", time: "10:30", avatar: INITIAL_SERVICES[1].avatar, unread: 2 },
    { id: 2, name: "Carlos Silva", lastMessage: "Obrigado pelo feedback!", time: "Ontem", avatar: INITIAL_SERVICES[0].avatar, unread: 0 },
];

const INITIAL_MESSAGES = {
    1: [
        { id: 1, text: "Bom dia! O orçamento inclui os produtos?", sender: 'me', time: '09:15' },
        { id: 2, text: "Bom dia! Sim, levamos tudo.", sender: 'them', time: '09:20' },
        { id: 3, text: "Excelente. Podemos marcar para amanhã?", sender: 'me', time: '09:25' },
        { id: 4, text: "Confirmado! Chego às 10h amanhã.", sender: 'them', time: '10:30' }
    ],
    2: [
        { id: 1, text: "O serviço ficou impecável. Obrigado!", sender: 'me', time: 'Ontem' },
        { id: 2, text: "Obrigado pelo feedback!", sender: 'them', time: 'Ontem' }
    ]
};

const APPOINTMENTS = [
    { id: 1, service: "Eletricista", provider: "Carlos Silva", avatar: INITIAL_SERVICES[0].avatar, date: "Hoje", time: "14:00", status: "Confirmado", color: "text-green-600 bg-green-50 dark:bg-green-900/30 dark:text-green-400", icon: "check-circle" },
    { id: 2, service: "Montagem de Móveis", provider: "Roberto Souza", avatar: INITIAL_SERVICES[2].avatar, date: "Amanhã", time: "10:00", status: "Pendente", color: "text-yellow-600 bg-yellow-50 dark:bg-yellow-900/30 dark:text-yellow-400", icon: "clock" },
];

// --- HELPERS ---
const parsePrice = (priceStr) => parseInt(priceStr.replace(/[^0-9]/g, '')) || 0;

const Icon = ({ name, size = 20, className = "" }) => {
    if (name === 'whatsapp') { const PhoneIcon = LucideIcons['Phone']; return <PhoneIcon size={size} className={className} />; }
    if (name === 'google') return <span className={`flex items-center justify-center font-bold text-lg ${className}`}>G</span>;
    const pascalName = name.split('-').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('');
    const LucideIcon = LucideIcons[pascalName] || LucideIcons[name] || LucideIcons['CircleHelp'];
    if (!LucideIcon) return null;
    return <LucideIcon size={size} className={className} />;
};

const Badge = ({ text, type = "default" }) => {
    const styles = {
        default: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
        category: "bg-blue-50 text-blue-700 border-blue-100 border font-bold dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800"
    };
    return <span className={`px-2.5 py-1 rounded-lg text-[10px] uppercase tracking-wide font-semibold ${styles[type] || styles.default}`}>{text}</span>;
};

// --- API UTILS ---
const fetchWithBackoff = async (url, options, maxRetries = 3) => {
    for (let i = 0; i < maxRetries; i++) {
        try {
            const response = await fetch(url, options);
            if (!response.ok) throw new Error(`API error: ${response.status}`);
            return response;
        } catch (error) {
            if (i === maxRetries - 1) throw error;
            await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
        }
    }
};

const generateImage = async (prompt) => {
    const apiKey = ""; 
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${apiKey}`;
    const payload = { instances: [{ prompt: `Estilo de foto profissional para app de serviço, foto horizontal, fundo desfocado: ${prompt}` }], parameters: { "sampleCount": 1 } };
    try {
        const response = await fetchWithBackoff(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const result = await response.json();
        if (result.predictions?.[0]?.bytesBase64Encoded) return `data:image/png;base64,${result.predictions[0].bytesBase64Encoded}`;
    } catch (error) { console.error("Img Gen Error:", error); }
    return null; 
};

const generateLLMContent = async (service) => {
    const apiKey = "";
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
    const userQuery = `Serviço: ${service.title}. Categoria: ${service.category}. Descrição: ${service.desc}. Gere plano JSON: title, estimatedDuration, preparationSteps[], executionSteps[], costFactors[]. PT-PT.`;
    const responseSchema = { type: "OBJECT", properties: { title: {type:"STRING"}, estimatedDuration: {type:"STRING"}, preparationSteps: {type:"ARRAY", items:{type:"STRING"}}, executionSteps: {type:"ARRAY", items:{type:"STRING"}}, costFactors: {type:"ARRAY", items:{type:"STRING"}} } };
    try {
        const response = await fetchWithBackoff(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: userQuery }] }], generationConfig: { responseMimeType: "application/json", responseSchema: responseSchema } }) });
        const result = await response.json();
        return JSON.parse(result.candidates?.[0]?.content?.parts?.[0]?.text);
    } catch (error) { console.error("LLM Error:", error); return null; }
};

// --- COMPONENTES UI ---

const ToggleSwitch = ({ checked, onChange }) => (
    <button onClick={() => onChange(!checked)} className={`w-12 h-7 rounded-full transition-colors relative ${checked ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600'}`}>
        <div className={`w-5 h-5 bg-white rounded-full shadow-md absolute top-1 left-1 transition-transform ${checked ? 'translate-x-5' : ''}`}></div>
    </button>
);

const FilterButton = ({ label, active, onClick }) => (
    <button onClick={onClick} className={`whitespace-nowrap px-4 py-2 rounded-full text-xs font-bold transition-colors shadow-sm border ${active ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-400'}`}>
        {label}
    </button>
);

const FeaturedCard = ({ data, onClick, loading }) => (
    <div onClick={() => onClick(data)} className="group bg-white dark:bg-gray-800 rounded-3xl overflow-hidden shadow-sm border border-gray-100 dark:border-gray-700 mb-6 active:scale-[0.98] transition-all duration-300 cursor-pointer">
        <div className="relative aspect-[4/3] overflow-hidden">
            {loading ? (
                <div className="w-full h-full flex items-center justify-center bg-gray-200 dark:bg-gray-700 animate-pulse"><Icon name="loader" size={40} className="text-gray-500 dark:text-gray-400 animate-spin" /></div>
            ) : (
                <img src={data.image} alt={data.title} onError={(e) => { e.target.src = "https://placehold.co/800x600/6b7280/ffffff?text=Erro"; }} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
            )}
            <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-md px-2.5 py-1 rounded-full shadow-sm flex items-center gap-1">
                <Icon name="star" size={12} className="text-yellow-500 fill-yellow-500" /><span className="text-xs font-bold text-gray-900">{data.rating}</span>
            </div>
        </div>
        <div className="p-5">
            <div className="flex justify-between items-start mb-2">
                <div><h3 className="font-bold text-gray-900 dark:text-white text-lg leading-tight mb-1">{data.title}</h3><p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1"><Icon name="map-pin" size={14} /> {data.location}</p></div>
                <div className="bg-blue-50 dark:bg-blue-900/30 px-3 py-1 rounded-full whitespace-nowrap"><span className="text-sm font-bold text-blue-700 dark:text-blue-300">{data.price}</span></div>
            </div>
            <div className="mt-4 pt-4 border-t border-gray-50 dark:border-gray-700 flex items-center gap-3">
                <img src={data.avatar} className="w-8 h-8 rounded-full border border-gray-200 dark:border-gray-600" /><span className="text-sm font-medium text-gray-600 dark:text-gray-300">Por {data.provider}</span>
            </div>
        </div>
    </div>
);

const CompactResultCard = ({ data, onClick, loading }) => (
    <div onClick={() => onClick(data)} className="bg-white dark:bg-gray-800 p-3 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 mb-3 active:scale-[0.98] transition-transform flex gap-4 fade-in">
        {loading ? <div className="w-24 h-24 rounded-xl bg-gray-200 dark:bg-gray-700 shrink-0 animate-pulse" /> : <img src={data.image} className="w-24 h-24 rounded-xl object-cover bg-gray-100 dark:bg-gray-700 shrink-0" alt="" />}
        <div className="flex-1 flex flex-col justify-between py-1 min-w-0">
            <div>
                <div className="flex justify-between items-start mb-1"><span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-full uppercase">{data.category}</span><div className="flex items-center gap-1 text-xs font-bold text-gray-800 dark:text-gray-200"><Icon name="star" size={12} className="text-yellow-400 fill-yellow-400" />{data.rating}</div></div>
                <h3 className="font-bold text-gray-900 dark:text-white text-sm leading-tight line-clamp-2">{data.title}</h3>
            </div>
            <div className="flex justify-between items-end mt-2"><span className="text-xs text-gray-500 dark:text-gray-400 truncate">{data.provider}</span><span className="font-bold text-blue-600 dark:text-blue-400 text-sm whitespace-nowrap">{data.price}</span></div>
        </div>
    </div>
);

const AppointmentCard = ({ data }) => (
    <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex gap-4 items-center mb-4 transition-transform active:scale-[0.99]">
        <div className="relative">
            <img src={data.avatar} className="w-14 h-14 rounded-full object-cover border-2 border-white dark:border-gray-600 shadow-md" alt={data.provider} />
            <div className={`absolute -bottom-1 -right-1 p-1 rounded-full border-2 border-white dark:border-gray-800 ${data.status === 'Confirmado' ? 'bg-green-500' : data.status === 'Pendente' ? 'bg-yellow-500' : 'bg-blue-500'}`}>
                <Icon name={data.icon} size={10} className="text-white" />
            </div>
        </div>
        <div className="flex-1 min-w-0">
            <div className="flex justify-between items-start mb-1">
                <h3 className="font-bold text-gray-900 dark:text-white truncate">{data.service}</h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${data.color}`}>{data.status}</span>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">com {data.provider}</p>
            <div className="flex items-center gap-3 text-xs font-medium text-gray-700 dark:text-gray-300">
                <div className="flex items-center gap-1 bg-gray-50 dark:bg-gray-700 px-2 py-1 rounded-md"><Icon name="calendar" size={12} className="text-gray-400" /> {data.date}</div>
                <div className="flex items-center gap-1 bg-gray-50 dark:bg-gray-700 px-2 py-1 rounded-md"><Icon name="clock" size={12} className="text-gray-400" /> {data.time}</div>
            </div>
        </div>
    </div>
);

// --- TELAS SECUNDÁRIAS ---

const AuthScreen = ({ onAuthenticate, onGuestAccess }) => {
    const [view, setView] = useState('login');
    const [role, setRole] = useState('client');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleAuth = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        try {
            if (view === 'login') await signInWithEmailAndPassword(auth, email, password);
            else await updateProfile((await createUserWithEmailAndPassword(auth, email, password)).user, { displayName: role === 'provider' ? 'Prestador Novo' : 'Cliente Novo' });
            onAuthenticate({ role });
        } catch (error) { console.error(error); alert("Erro na autenticação."); setIsLoading(false); }
    };

    const handleDemo = async (demoRole) => {
        setIsLoading(true);
        try {
            if (initialAuthToken) await signInWithCustomToken(auth, initialAuthToken);
            else await signInAnonymously(auth);
            onAuthenticate({ role: demoRole });
        } catch (e) { console.error(e); setIsLoading(false); }
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-gray-900 flex items-center justify-center p-6 fade-in text-gray-900 dark:text-white">
            <div className="w-full max-w-md bg-white dark:bg-gray-800 rounded-3xl shadow-xl p-8 border border-gray-100 dark:border-gray-700">
                <div className="text-center mb-8">
                    <div className="bg-blue-600 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-500/30"><Icon name="zap" size={32} className="text-white" /></div>
                    <h1 className="text-3xl font-extrabold tracking-tight">FazAí</h1>
                </div>
                {view === 'register' && (
                    <div className="flex gap-2 mb-6 p-1 bg-gray-100 dark:bg-gray-700 rounded-xl">
                        <button onClick={() => setRole('client')} className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${role === 'client' ? 'bg-white dark:bg-gray-600 text-blue-600 shadow-sm' : 'text-gray-500 dark:text-gray-400'}`}>Cliente</button>
                        <button onClick={() => setRole('provider')} className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${role === 'provider' ? 'bg-white dark:bg-gray-600 text-blue-600 shadow-sm' : 'text-gray-500 dark:text-gray-400'}`}>Prestador</button>
                    </div>
                )}
                <form onSubmit={handleAuth} className="space-y-4">
                    <div className="space-y-1"><label className="text-xs font-bold text-gray-500 uppercase ml-1">Email</label><input type="email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-900 border-none rounded-xl p-3 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500" placeholder="exemplo@email.com" /></div>
                    <div className="space-y-1"><label className="text-xs font-bold text-gray-500 uppercase ml-1">Senha</label><input type="password" required value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-900 border-none rounded-xl p-3 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500" placeholder="••••••••" /></div>
                    <button type="submit" disabled={isLoading} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl shadow-lg transition-all active:scale-[0.98] disabled:opacity-70 flex justify-center gap-2">{isLoading ? <Icon name="loader" className="animate-spin" /> : (view === 'login' ? 'Entrar' : 'Criar Conta')}</button>
                </form>
                <div className="mt-6 text-center"><p className="text-sm text-gray-500 dark:text-gray-400">{view === 'login' ? "Não tem conta? " : "Já tem conta? "}<button onClick={() => setView(view === 'login' ? 'register' : 'login')} className="text-blue-600 font-bold hover:underline">{view === 'login' ? 'Registe-se' : 'Entrar'}</button></p></div>
                <div className="mt-8 pt-6 border-t border-gray-100 dark:border-gray-700">
                    <p className="text-xs text-center text-gray-400 mb-4 uppercase font-bold tracking-wide">Acesso Rápido (Demo)</p>
                    <div className="grid grid-cols-2 gap-3">
                        <button onClick={() => handleDemo('client')} className="py-2 px-4 border border-gray-200 dark:border-gray-600 rounded-xl text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">Demo Cliente</button>
                        <button onClick={() => handleDemo('provider')} className="py-2 px-4 border border-gray-200 dark:border-gray-600 rounded-xl text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">Demo Prestador</button>
                    </div>
                     <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700 text-center">
                        <button onClick={onGuestAccess} className="text-sm font-bold text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">Continuar sem Login</button>
                    </div>
                </div>
            </div>
        </div>
    );
};

const SettingsScreen = ({ onBack, isDarkMode, toggleTheme }) => (
    <div className="px-5 pt-4 slide-up min-h-screen bg-slate-50 dark:bg-gray-900 text-gray-900 dark:text-white">
        <div className="flex items-center gap-3 mb-6"><button onClick={onBack} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-800"><Icon name="arrow-left" size={24} /></button><h1 className="text-2xl font-bold">Definições</h1></div>
        <div className="space-y-4">
            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm flex justify-between items-center"><div className="flex items-center gap-3"><div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg text-blue-600 dark:text-blue-400"><Icon name="moon" size={20} /></div><span className="font-medium">Modo Escuro</span></div><ToggleSwitch checked={isDarkMode} onChange={toggleTheme} /></div>
            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm flex justify-between items-center cursor-pointer"><div className="flex items-center gap-3"><div className="p-2 bg-green-100 dark:bg-green-900 rounded-lg text-green-600 dark:text-green-400"><Icon name="bell" size={20} /></div><span className="font-medium">Notificações Push</span></div><ToggleSwitch checked={true} onChange={()=>{}} /></div>
        </div>
    </div>
);

const NotificationsScreen = ({ onBack }) => (
    <div className="px-5 pt-4 slide-up min-h-screen bg-slate-50 dark:bg-gray-900 text-gray-900 dark:text-white">
        <div className="flex items-center gap-3 mb-6"><button onClick={onBack} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-800"><Icon name="arrow-left" size={24} /></button><h1 className="text-2xl font-bold">Notificações</h1></div>
        <div className="space-y-3">
            {[{ title: "Serviço Confirmado", desc: "Carlos Silva confirmou para hoje.", time: "2h atrás", unread: true }].map((notif, i) => (
                <div key={i} className={`bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border-l-4 ${notif.unread ? 'border-blue-500' : 'border-transparent'}`}><h3 className="font-bold text-sm">{notif.title}</h3><p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{notif.desc}</p><span className="text-[10px] text-gray-400 mt-2 block">{notif.time}</span></div>
            ))}
        </div>
    </div>
);

const HelpScreen = ({ onBack }) => (
    <div className="px-5 pt-4 slide-up min-h-screen bg-slate-50 dark:bg-gray-900 text-gray-900 dark:text-white">
        <div className="flex items-center gap-3 mb-6"><button onClick={onBack} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-800"><Icon name="arrow-left" size={24} /></button><h1 className="text-2xl font-bold">Ajuda</h1></div>
        <div className="space-y-4"><div className="bg-blue-600 text-white p-6 rounded-2xl shadow-lg"><h2 className="text-xl font-bold mb-2">Precisa de ajuda?</h2><p className="text-blue-100 text-sm mb-4">Estamos disponíveis 24/7.</p><button className="bg-white text-blue-600 px-4 py-2 rounded-lg text-sm font-bold w-full">Contactar Suporte</button></div></div>
    </div>
);

const ChatDetailScreen = ({ contact, onBack }) => {
    const [messages, setMessages] = useState(INITIAL_MESSAGES[contact.id] || []);
    const [input, setInput] = useState("");

    const handleSend = () => {
        if (!input.trim()) return;
        const newMsg = { id: Date.now(), text: input, sender: 'me', time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) };
        setMessages([...messages, newMsg]);
        setInput("");
        setTimeout(() => { setMessages(prev => [...prev, { id: Date.now()+1, text: "Obrigado pela mensagem!", sender: 'them', time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) }]); }, 2000);
    };

    return (
        <div className="flex flex-col h-screen bg-slate-50 dark:bg-gray-900 slide-up fixed inset-0 z-[60] text-gray-900 dark:text-white">
            <div className="flex items-center gap-3 p-4 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 shadow-sm"><button onClick={onBack} className="p-2 -ml-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"><Icon name="arrow-left" /></button><img src={contact.avatar} className="w-10 h-10 rounded-full object-cover" /><div><h3 className="font-bold leading-tight">{contact.name}</h3><span className="text-xs text-green-500 font-medium">Online</span></div></div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">{messages.map(msg => (<div key={msg.id} className={`flex ${msg.sender === 'me' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[75%] p-3 rounded-2xl shadow-sm text-sm ${msg.sender === 'me' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 rounded-bl-none'}`}><p>{msg.text}</p><p className={`text-[10px] mt-1 text-right ${msg.sender === 'me' ? 'text-blue-200' : 'text-gray-400'}`}>{msg.time}</p></div></div>))}</div>
            <div className="p-4 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-800 safe-area-bottom"><div className="flex gap-2"><input className="flex-1 bg-gray-100 dark:bg-gray-700 rounded-xl px-4 py-3 outline-none text-gray-900 dark:text-white placeholder-gray-500" placeholder="Escreva uma mensagem..." value={input} onChange={e => setInput(e.target.value)} onKeyPress={e => e.key === 'Enter' && handleSend()} /><button onClick={handleSend} className="bg-blue-600 text-white p-3 rounded-xl hover:bg-blue-700 transition-colors"><Icon name="send" /></button></div></div>
        </div>
    );
};

const ChatScreen = () => {
    const [selectedContact, setSelectedContact] = useState(null);
    if (selectedContact) return <ChatDetailScreen contact={selectedContact} onBack={() => setSelectedContact(null)} />;
    return (
        <div className="px-5 pt-4 slide-up text-gray-900 dark:text-white">
            <h1 className="text-2xl font-bold mb-6">Mensagens</h1>
            <div className="space-y-3">{CHAT_CONTACTS.map(c => (<div key={c.id} onClick={() => setSelectedContact(c)} className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center gap-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"><div className="relative"><img src={c.avatar} className="w-12 h-12 rounded-full object-cover" />{c.unread > 0 && <span className="absolute top-0 right-0 h-3 w-3 bg-red-500 rounded-full border-2 border-white dark:border-gray-800"></span>}</div><div className="flex-1"><h3 className="font-bold">{c.name}</h3><p className={`text-sm ${c.unread > 0 ? 'font-semibold text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>{c.lastMessage}</p></div><div className="text-right"><span className="text-xs text-gray-400">{c.time}</span></div></div>))}</div>
        </div>
    );
};

const DetailScreen = ({ service, onBack, onRequireAuth }) => {
    const [showContactModal, setShowContactModal] = useState(false);
    const [detailedPlan, setDetailedPlan] = useState(null);
    const [isGenerating, setIsGenerating] = useState(false);

    const handleAction = (action) => { if (!auth.currentUser) onRequireAuth(); else action(); };
    const handleGeneratePlan = async () => { setIsGenerating(true); setDetailedPlan(await generateLLMContent(service)); setIsGenerating(false); };

    return (
        <div className="bg-white dark:bg-gray-900 min-h-screen pb-24 slide-up relative z-50 text-gray-900 dark:text-white">
            <div className="relative h-80 w-full"><img src={service.image} className="w-full h-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent"></div><button onClick={onBack} className="absolute top-12 left-5 bg-white/20 backdrop-blur-md p-2.5 rounded-full text-white active:bg-white/40 border border-white/20"><Icon name="arrow-left" size={24} /></button><div className="absolute bottom-8 left-5 right-5 text-white"><Badge text={service.category} type="category" /><h1 className="text-3xl font-bold leading-tight mt-2 text-shadow-sm">{service.title}</h1><p className="flex items-center gap-1 text-white/90 mt-1 font-medium"><Icon name="map-pin" size={16} /> {service.location}</p></div></div>
            <div className="px-6 py-8 -mt-6 bg-white dark:bg-gray-900 rounded-t-[32px] relative">
                <div className="flex justify-between items-center mb-8"><div className="flex items-center gap-3"><div className="relative"><img src={service.avatar} className="w-14 h-14 rounded-full border-4 border-white dark:border-gray-800 shadow-md" />{service.verified && <div className="absolute bottom-0 right-0 bg-green-500 border-2 border-white dark:border-gray-800 rounded-full p-0.5"><Icon name="check" size={10} className="text-white" /></div>}</div><div><h3 className="font-bold text-base">{service.provider}</h3><div className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400"><Icon name="star" size={14} className="text-yellow-400 fill-yellow-400" /><span className="font-bold text-gray-900 dark:text-white">{service.rating}</span></div></div></div><div className="text-right"><span className="block text-3xl font-extrabold text-blue-600 dark:text-blue-400 tracking-tight whitespace-nowrap">{service.price}</span><span className="text-xs font-bold text-gray-400 uppercase">/ {service.unit}</span></div></div>
                <hr className="border-gray-100 dark:border-gray-800 mb-8" />
                <div className="mb-8"><h4 className="font-bold text-lg mb-3">Sobre o serviço</h4><p className="text-gray-600 dark:text-gray-300 text-base leading-relaxed">{service.desc}</p></div>
                {service.gallery && service.gallery.length > 0 && (<div className="mb-8"><h4 className="font-bold text-lg mb-3">Trabalhos Anteriores</h4><div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">{service.gallery.map((img, idx) => <img key={idx} src={img} className="w-32 h-32 rounded-xl object-cover border border-gray-100 dark:border-gray-800 shadow-sm" alt={`Trabalho ${idx}`} />)}</div></div>)}
                <button onClick={handleGeneratePlan} disabled={isGenerating} className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold py-3 rounded-xl shadow-lg shadow-purple-200 dark:shadow-none transition-transform active:scale-[0.99] disabled:opacity-50 mb-8">{isGenerating ? <><Icon name="loader" size={20} className="animate-spin" /> A Gerar Plano...</> : <><Icon name="sparkles" size={20} /> Gerar Plano com IA</>}</button>
                {detailedPlan && (<div className="bg-gray-50 dark:bg-gray-800 p-6 rounded-2xl border border-gray-200 dark:border-gray-700 fade-in mb-8"><h4 className="font-extrabold text-blue-600 dark:text-blue-400 text-xl mb-4">{detailedPlan.title}</h4><div className="space-y-4 text-sm text-gray-700 dark:text-gray-300"><div><strong>Duração:</strong> {detailedPlan.estimatedDuration}</div><div><strong>Execução:</strong> <ul className="list-disc pl-5 mt-1">{detailedPlan.executionSteps.map((s,i)=><li key={i}>{s}</li>)}</ul></div></div></div>)}
            </div>
            <div className="fixed bottom-0 left-0 right-0 p-5 bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800 safe-area-bottom shadow-[0_-5px_20px_rgba(0,0,0,0.05)] z-50"><div className="flex gap-3 max-w-xl mx-auto md:max-w-none lg:max-w-full lg:pl-64"><button className="flex-1 bg-blue-600 active:bg-blue-700 text-white font-bold py-4 rounded-2xl shadow-lg shadow-blue-200 dark:shadow-none flex items-center justify-center gap-2 text-lg" onClick={() => handleAction(() => setShowContactModal(true))}>Contratar Agora</button></div></div>
            {showContactModal && (<div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm fade-in"><div className="bg-white dark:bg-gray-800 rounded-3xl p-6 w-full max-w-sm text-center shadow-2xl"><h3 className="text-xl font-bold mb-4">Escolha como contactar</h3><div className="space-y-3"><a href={`https://wa.me/${service.phone}`} target="_blank" className="flex items-center justify-center gap-3 w-full bg-green-500 hover:bg-green-600 text-white font-bold py-3 rounded-xl transition-colors"><Icon name="whatsapp" size={24} /> Conversar no WhatsApp</a><a href={`mailto:${service.email}`} className="flex items-center justify-center gap-3 w-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-900 dark:text-white font-bold py-3 rounded-xl transition-colors"><Icon name="mail" size={24} /> Enviar Email</a></div><button onClick={() => setShowContactModal(false)} className="mt-6 text-gray-500 dark:text-gray-400 font-medium text-sm">Cancelar</button></div></div>)}
        </div>
    );
};

const HomeScreen = ({ onServiceSelect, searchTerm, setSearchTerm, isSearching, services, isLoadingImages }) => {
    const [pricePreset, setPricePreset] = useState('all'); 
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');
    const [priceSort, setPriceSort] = useState('none'); 
    const [locationFilter, setLocationFilter] = useState('all');
    const [isGPSLoading, setIsGPSLoading] = useState(false);
    const [showFilters, setShowFilters] = useState(false);

    const locations = useMemo(() => ['all', ...new Set(services.map(s => s.location.split(',')[1]?.trim() || s.location))], [services]);

    const handleGPSDetection = () => { setIsGPSLoading(true); setTimeout(() => { setLocationFilter('Lisboa, Centro'); setIsGPSLoading(false); }, 1500); };

    const filtered = useMemo(() => {
        let result = services.filter(s => {
            const matchesSearch = s.title.toLowerCase().includes(searchTerm.toLowerCase()) || s.category.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesLocation = locationFilter === 'all' || s.location.includes(locationFilter);
            const priceVal = parsePrice(s.price);
            let matchesPrice = true;
            if (minPrice || maxPrice) {
                const min = minPrice ? parseFloat(minPrice) : 0;
                const max = maxPrice ? parseFloat(maxPrice) : Infinity;
                matchesPrice = priceVal >= min && priceVal <= max;
            } else {
                if (pricePreset === 'low') matchesPrice = priceVal <= 30;
                else if (pricePreset === 'medium') matchesPrice = priceVal > 30 && priceVal <= 60;
                else if (pricePreset === 'high') matchesPrice = priceVal > 60;
            }
            return matchesSearch && matchesLocation && matchesPrice;
        });
        if (priceSort === 'asc') result.sort((a, b) => parsePrice(a.price) - parsePrice(b.price));
        else if (priceSort === 'desc') result.sort((a, b) => parsePrice(b.price) - parsePrice(a.price));
        return result;
    }, [services, searchTerm, locationFilter, pricePreset, minPrice, maxPrice, priceSort]);

    return (
        <div className="px-5 pt-4 pb-4">
            <div className="relative mb-4 flex gap-2"><div className="relative flex-1"><div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"><Icon name="search" size={18} /></div><input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Procurar serviços..." className="w-full bg-gray-100 dark:bg-gray-800 border-none rounded-2xl py-3.5 pl-10 pr-10 text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 transition-all shadow-inner" />{searchTerm && <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 bg-gray-200 dark:bg-gray-700 rounded-full p-0.5"><Icon name="x" size={14} /></button>}</div><button onClick={() => setShowFilters(!showFilters)} className={`p-3.5 rounded-2xl border transition-colors ${showFilters ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700'}`}><Icon name="sliders-horizontal" size={20} /></button></div>
            {showFilters && (<div className="mb-6 p-5 bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-lg fade-in"><div className="flex justify-between items-center mb-4"><h3 className="text-base font-bold text-gray-900 dark:text-white">Filtros</h3><button onClick={() => {setPricePreset('all'); setMinPrice(''); setMaxPrice(''); setLocationFilter('all'); setPriceSort('none');}} className="text-xs text-blue-600 dark:text-blue-400 font-bold bg-blue-50 dark:bg-blue-900/20 px-3 py-1 rounded-lg">Limpar Tudo</button></div><div className="space-y-5"><div><div className="flex justify-between items-center mb-2"><p className="text-xs text-gray-500 dark:text-gray-400 font-bold uppercase">Preço (€)</p><select value={priceSort} onChange={(e) => setPriceSort(e.target.value)} className="text-xs font-bold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 border-none rounded-lg px-2 py-1 outline-none"><option value="none">Relevância</option><option value="asc">Menor Preço</option><option value="desc">Maior Preço</option></select></div><div className="flex gap-3 mb-3"><div className="flex-1 relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs font-bold">€</span><input type="number" placeholder="Mín" value={minPrice} onChange={(e) => { setMinPrice(e.target.value); setPricePreset('custom'); }} className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl py-2 pl-8 pr-3 text-sm font-semibold outline-none focus:border-blue-500 transition-colors dark:text-white" /></div><div className="flex-1 relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs font-bold">€</span><input type="number" placeholder="Máx" value={maxPrice} onChange={(e) => { setMaxPrice(e.target.value); setPricePreset('custom'); }} className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl py-2 pl-8 pr-3 text-sm font-semibold outline-none focus:border-blue-500 transition-colors dark:text-white" /></div></div><div className="flex gap-2 overflow-x-auto no-scrollbar">{[{ id: 'all', label: 'Todos' }, { id: 'low', label: 'Até 30' }, { id: 'medium', label: '30 - 60' }, { id: 'high', label: '60+' }].map(opt => (<FilterButton key={opt.id} label={opt.label} active={pricePreset === opt.id && !minPrice && !maxPrice} onClick={() => { setPricePreset(opt.id); setMinPrice(''); setMaxPrice(''); }} />))}</div></div><hr className="border-gray-100 dark:border-gray-700" /><div><p className="text-xs text-gray-500 dark:text-gray-400 mb-2 font-bold uppercase">Localização</p><div className="flex gap-2"><div className="relative flex-1"><div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"><Icon name="map-pin" size={16} /></div><select value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)} className="w-full appearance-none bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl py-2.5 pl-10 pr-8 text-sm font-semibold text-gray-700 dark:text-gray-200 outline-none focus:border-blue-500 transition-colors"><option value="all">Todas as Regiões</option>{locations.filter(l => l !== 'all').map(loc => <option key={loc} value={loc}>{loc}</option>)}</select><div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"><Icon name="chevron-down" size={14} /></div></div><button onClick={handleGPSDetection} disabled={isGPSLoading} className="px-4 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-xl border border-blue-100 dark:border-blue-800 hover:bg-blue-100 transition-colors flex items-center justify-center disabled:opacity-50">{isGPSLoading ? <Icon name="loader" size={20} className="animate-spin" /> : <Icon name="locate-fixed" size={20} />}</button></div></div></div></div>)}
            {isLoadingImages && !isSearching && <div className="flex items-center gap-3 p-4 mb-4 bg-yellow-50 dark:bg-yellow-900/30 border border-yellow-200 dark:border-yellow-800 rounded-xl fade-in"><Icon name="lightbulb" size={24} className="text-yellow-600 dark:text-yellow-400" /><p className="text-sm text-yellow-800 dark:text-yellow-300 font-medium">A gerar imagens...</p></div>}
            {!isSearching && !showFilters && (<div className="mb-6 overflow-x-auto no-scrollbar flex gap-2">{['Elétrica', 'Limpeza', 'Montagem', 'Hidráulica', 'Jardinagem'].map(cat => (<FilterButton key={cat} label={cat} onClick={() => setSearchTerm(cat)} active={false} />))}</div>)}
            <div>{(isSearching || showFilters || pricePreset !== 'all' || minPrice || maxPrice || locationFilter !== 'all') ? (<div className="fade-in"><div className="flex justify-between items-end mb-4"><h2 className="text-lg font-bold text-gray-900 dark:text-white">Resultados</h2><span className="text-xs text-gray-500 dark:text-gray-400 font-medium">{filtered.length} encontrados</span></div><div className="grid grid-cols-1 md:grid-cols-2 gap-4">{filtered.length > 0 ? filtered.map(s => <CompactResultCard key={s.id} data={s} onClick={onServiceSelect} loading={isLoadingImages} />) : <div className="md:col-span-2 text-center py-10 opacity-60"><Icon name="search-x" size={40} className="mx-auto mb-2 text-gray-400" /><p>Nenhum serviço encontrado.</p></div>}</div></div>) : (<div className="fade-in"><h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Destaques</h2><div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{services.slice(0, 3).map(s => <FeaturedCard key={s.id} data={s} onClick={onServiceSelect} loading={isLoadingImages} />)}</div><div className="mt-8 mb-4 flex justify-between items-center"><h2 className="text-xl font-bold text-gray-900 dark:text-white">Novidades</h2><span className="text-blue-600 dark:text-blue-400 text-sm font-bold cursor-pointer">Ver tudo</span></div><div className="grid grid-cols-1 md:grid-cols-2 gap-4">{services.slice(3).map(s => <CompactResultCard key={s.id} data={s} onClick={onServiceSelect} loading={isLoadingImages} />)}</div></div>)}</div>
        </div>
    );
};

const ScheduleScreen = () => {
    const [tab, setTab] = useState('upcoming');
    const list = APPOINTMENTS.filter(a => tab === 'upcoming' ? (a.status === 'Confirmado' || a.status === 'Pendente') : a.status === 'Concluído');

    return (
        <div className="px-5 pt-4 slide-up min-h-screen text-gray-900 dark:text-white">
            <div className="flex justify-between items-center mb-6"><h1 className="text-2xl font-bold">Minha Agenda</h1><button className="bg-gray-100 dark:bg-gray-800 p-2 rounded-full text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"><Icon name="calendar-plus" size={20} /></button></div>
            <div className="flex p-1 bg-gray-100 dark:bg-gray-800 rounded-xl mb-6"><button onClick={() => setTab('upcoming')} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${tab === 'upcoming' ? 'bg-white dark:bg-gray-700 shadow-sm' : 'text-gray-500 dark:text-gray-400'}`}>Próximos</button><button onClick={() => setTab('history')} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${tab === 'history' ? 'bg-white dark:bg-gray-700 shadow-sm' : 'text-gray-500 dark:text-gray-400'}`}>Histórico</button></div>
            <div className="space-y-4">{list.length > 0 ? list.map(a => <AppointmentCard key={a.id} data={a} />) : (<div className="text-center py-12 opacity-50"><Icon name="calendar-off" size={48} className="mx-auto mb-3 text-gray-300 dark:text-gray-600" /><p className="text-gray-500 dark:text-gray-400">Nenhum agendamento encontrado.</p></div>)}</div>
        </div>
    );
};

const ProfileScreen = ({ onNewOffer, onNavigate }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [user, setUser] = useState({ name: 'Julia Moraes', email: 'julia@app.com', phone: '', cnpj: '', bio: 'Apaixonada por soluções práticas.', isProvider: false, avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop' });
    const [formUser, setFormUser] = useState(user);
    const [isCreatingOffer, setIsCreatingOffer] = useState(false);
    const [newOffer, setNewOffer] = useState({ title: '', category: 'Elétrica', price: '', desc: '', image: null });
    const [isPublishing, setIsPublishing] = useState(false);

    const handleImageUpload = (e) => { const file = e.target.files[0]; if (file) { const reader = new FileReader(); reader.onloadend = () => setNewOffer({ ...newOffer, image: reader.result }); reader.readAsDataURL(file); } };
    const handlePublishOffer = () => { setIsPublishing(true); setTimeout(() => { const offer = { id: Date.now(), ...newOffer, price: `€ ${newOffer.price}`, provider: user.name, avatar: user.avatar, rating: 5.0, reviews: 0, unit: 'serviço', location: 'Lisboa', verified: user.cnpj.length > 0, image: newOffer.image || "https://placehold.co/800x600/1e3a8a/ffffff?text=Serviço" }; onNewOffer(offer); setIsPublishing(false); setIsCreatingOffer(false); alert("Oferta publicada!"); }, 1500); };

    if (isCreatingOffer) {
        return (
            <div className="px-5 pt-4 slide-up min-h-screen bg-slate-50 dark:bg-gray-900 text-gray-900 dark:text-white">
                <button onClick={() => setIsCreatingOffer(false)} className="mb-4 text-gray-500 flex items-center gap-2"><Icon name="arrow-left" size={20} /> Voltar</button>
                <h1 className="text-2xl font-bold mb-6">Criar Nova Oferta</h1>
                <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm space-y-4">
                    <div><label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Título</label><input className="w-full bg-gray-50 dark:bg-gray-700 border-none rounded-xl p-3" value={newOffer.title} onChange={e => setNewOffer({...newOffer, title: e.target.value})} /></div>
                    <div><label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Foto do Serviço</label><div className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl p-4 text-center cursor-pointer relative hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"><input type="file" accept="image/*" onChange={handleImageUpload} className="absolute inset-0 opacity-0 cursor-pointer" />{newOffer.image ? <img src={newOffer.image} className="h-32 w-full object-cover rounded-lg" /> : <div className="text-gray-400 py-4"><Icon name="image-plus" size={32} className="mx-auto mb-2" /><span className="text-sm">Toque para adicionar foto</span></div>}</div></div>
                    <div className="flex gap-4"><div className="flex-1"><label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Categoria</label><select className="w-full bg-gray-50 dark:bg-gray-700 border-none rounded-xl p-3" value={newOffer.category} onChange={e => setNewOffer({...newOffer, category: e.target.value})}>{['Elétrica', 'Limpeza', 'Montagem', 'Hidráulica', 'Jardinagem'].map(c => <option key={c} value={c}>{c}</option>)}</select></div><div className="w-1/3"><label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Preço (€)</label><input type="number" className="w-full bg-gray-50 dark:bg-gray-700 border-none rounded-xl p-3" value={newOffer.price} onChange={e => setNewOffer({...newOffer, price: e.target.value})} /></div></div>
                    <div><label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Descrição</label><textarea className="w-full bg-gray-50 dark:bg-gray-700 border-none rounded-xl p-3 h-32" value={newOffer.desc} onChange={e => setNewOffer({...newOffer, desc: e.target.value})}></textarea></div>
                    <button onClick={handlePublishOffer} disabled={isPublishing || !newOffer.title} className="w-full bg-blue-600 text-white font-bold py-4 rounded-xl shadow-lg flex justify-center items-center gap-2">{isPublishing ? 'Publicando...' : 'Publicar'}</button>
                </div>
            </div>
        );
    }

    return (
        <div className="px-5 pt-4 slide-up text-gray-900 dark:text-white">
            <div className="flex justify-between items-center mb-6"><h1 className="text-2xl font-bold">Meu Perfil</h1>{!isEditing && <button onClick={() => setIsEditing(true)} className="text-blue-600 font-semibold text-sm">Editar</button>}</div>
            <div className="bg-white dark:bg-gray-800 p-6 rounded-3xl shadow-lg mb-8 text-center relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-24 bg-gradient-to-r from-blue-600 to-indigo-600 opacity-10"></div>
                <div className="relative">
                    <img src={user.avatar} className="w-28 h-28 rounded-full object-cover mx-auto mb-4 border-4 border-white dark:border-gray-700 shadow-md" />
                    {isEditing ? (
                        <div className="space-y-3 text-left">
                            <input className="w-full border-b border-gray-200 dark:border-gray-700 bg-transparent py-1" value={formUser.name} onChange={e => setFormUser({...formUser, name: e.target.value})} placeholder="Nome" />
                            <input className="w-full border-b border-gray-200 dark:border-gray-700 bg-transparent py-1" value={formUser.bio} onChange={e => setFormUser({...formUser, bio: e.target.value})} placeholder="Bio" />
                            <input className="w-full border-b border-gray-200 dark:border-gray-700 bg-transparent py-1" value={formUser.cnpj} onChange={e => setFormUser({...formUser, cnpj: e.target.value})} placeholder="NIF/CNPJ" />
                            <div className="flex gap-2 pt-4"><button onClick={() => setIsEditing(false)} className="flex-1 py-2 bg-gray-100 dark:bg-gray-700 rounded-xl">Cancelar</button><button onClick={() => { setUser({...formUser, isProvider: formUser.cnpj.length > 5 || user.isProvider}); setIsEditing(false); }} className="flex-1 py-2 bg-blue-600 text-white rounded-xl">Salvar</button></div>
                        </div>
                    ) : (
                        <>
                            <h2 className="text-2xl font-bold flex items-center justify-center gap-2">{user.name} {user.cnpj && <Icon name="badge-check" size={20} className="text-blue-500 fill-blue-100" />}</h2>
                            <p className="text-gray-500 dark:text-gray-400 mb-2">{user.bio}</p>
                            {user.cnpj && <span className="bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-[10px] font-bold px-2 py-1 rounded-full uppercase border border-blue-100 dark:border-blue-800">Empresa Verificada</span>}
                        </>
                    )}
                </div>
            </div>
            <div className="mb-8">
                {!user.isProvider ? (
                    <div onClick={() => setUser({...user, isProvider: true})} className="bg-gradient-to-br from-gray-900 to-gray-800 p-6 rounded-3xl text-white shadow-xl relative overflow-hidden cursor-pointer"><div className="relative z-10"><h3 className="text-xl font-bold mb-2">Torne-se um Prestador</h3><p className="text-gray-300 text-sm mb-4">Comece a oferecer seus serviços hoje.</p><button className="bg-white text-gray-900 px-4 py-2 rounded-xl text-sm font-bold">Ativar</button></div><Icon name="briefcase" size={120} className="absolute -bottom-4 -right-4 text-white opacity-5" /></div>
                ) : (
                    <div className="space-y-4">
                        <h3 className="font-bold text-lg">Painel do Prestador</h3>
                        <div className="grid grid-cols-2 gap-4"><div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-2xl border border-green-100 dark:border-green-800"><p className="text-xs font-bold text-green-600 dark:text-green-400 uppercase mb-1">Ganhos</p><p className="text-2xl font-bold">€ 1.250</p></div><div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-2xl border border-blue-100 dark:border-blue-800"><p className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase mb-1">Views</p><p className="text-2xl font-bold">842</p></div></div>
                        <button onClick={() => setIsCreatingOffer(true)} className="w-full bg-blue-600 text-white p-4 rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2"><Icon name="plus-circle" size={24} /> Criar Nova Oferta</button>
                    </div>
                )}
            </div>
            <div className="space-y-2 pb-8">
                <h3 className="font-bold text-lg mb-3">Configurações</h3>
                {[{ icon: 'settings', label: 'Conta & Ajustes', action: () => onNavigate('settings') }, { icon: 'bell', label: 'Notificações', action: () => onNavigate('notifications') }, { icon: 'help-circle', label: 'Ajuda e Suporte', action: () => onNavigate('help') }].map((item, index) => (
                    <button key={index} onClick={item.action} className="w-full bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"><div className="flex items-center gap-4"><div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300"><Icon name={item.icon} size={20} /></div><span className="font-medium">{item.label}</span></div><Icon name="chevron-right" size={20} className="text-gray-400" /></button>
                ))}
            </div>
        </div>
    );
};

const App = () => {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isGuest, setIsGuest] = useState(false);
    const [currentTab, setCurrentTab] = useState('home');
    const [activeService, setActiveService] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [darkMode, setDarkMode] = useState(false);
    const [profileView, setProfileView] = useState('main'); 
    const [services, setServices] = useState(INITIAL_SERVICES);
    const [isLoadingImages, setIsLoadingImages] = useState(true);
    const [showLoginModal, setShowLoginModal] = useState(false);

    const isSearching = searchTerm.length > 0;

    useEffect(() => {
        const app = initializeApp(firebaseConfig);
        db = getFirestore(app);
        auth = getAuth(app);
        onAuthStateChanged(auth, (user) => {
            if (user && !user.isAnonymous) { setIsAuthenticated(true); setIsGuest(false); setShowLoginModal(false); }
            else setIsAuthenticated(false);
        });
        const loadImages = async () => {
            const updated = [...INITIAL_SERVICES];
            let changed = false;
            for (let i = 0; i < updated.length; i++) {
                if ((updated[i].image.startsWith('https://placehold.co/') || updated[i].id !== 3) && updated[i].imagePrompt) {
                    try { const url = await generateImage(updated[i].imagePrompt); if (url) { updated[i].image = url; changed = true; } } catch (e) {}
                }
            }
            if (changed) setServices(updated);
            setIsLoadingImages(false);
        };
        loadImages();
    }, []);

    const handleLoginSuccess = ({ role }) => setIsAuthenticated(true);
    const handleNewOffer = (offer) => { setServices([offer, ...services]); setCurrentTab('home'); };
    const requireAuth = (callback) => { if (isAuthenticated) callback(); else setShowLoginModal(true); };

    const renderContent = () => {
        if (activeService) return <DetailScreen service={activeService} onBack={() => setActiveService(null)} onRequireAuth={() => setShowLoginModal(true)} />;
        switch (currentTab) {
            case 'home': return <HomeScreen onServiceSelect={setActiveService} searchTerm={searchTerm} setSearchTerm={setSearchTerm} isSearching={isSearching} services={services} isLoadingImages={isLoadingImages} />;
            case 'schedule': return <ScheduleScreen />;
            case 'chat': return <ChatScreen />;
            case 'profile':
                if (profileView === 'settings') return <SettingsScreen onBack={() => setProfileView('main')} isDarkMode={darkMode} toggleTheme={() => setDarkMode(!darkMode)} />;
                if (profileView === 'notifications') return <NotificationsScreen onBack={() => setProfileView('main')} />;
                if (profileView === 'help') return <HelpScreen onBack={() => setProfileView('main')} />;
                return <ProfileScreen onNewOffer={handleNewOffer} onNavigate={setProfileView} />;
            default: return null;
        }
    };

    const NavItem = ({ name, icon, label }) => (
        <button onClick={() => {
            if (['schedule', 'chat', 'profile'].includes(name)) requireAuth(() => { setCurrentTab(name); setProfileView('main'); });
            else { setCurrentTab(name); if (name === 'home') setSearchTerm(''); }
        }} className={`flex items-center p-3 rounded-xl w-full ${currentTab === name ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-bold' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'}`}><Icon name={icon} size={20} className="mr-3" /><span className="text-sm">{label}</span></button>
    );

    if (!isAuthenticated && !isGuest) return <div className={darkMode ? 'dark' : ''}><AuthScreen onAuthenticate={handleLoginSuccess} onGuestAccess={() => setIsGuest(true)} /></div>;

    return (
        <div className={darkMode ? 'dark' : ''}>
            <div className="min-h-screen bg-slate-50 dark:bg-gray-900 text-gray-900 dark:text-white transition-colors duration-300 relative">
                {showLoginModal && (
                    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 fade-in">
                         <div className="relative w-full max-w-md">
                            <button onClick={() => setShowLoginModal(false)} className="absolute top-4 right-4 text-gray-500 hover:text-gray-700 dark:text-gray-400 z-10"><Icon name="x" size={24} /></button>
                            <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl overflow-hidden">
                                <div className="p-8 text-center border-b border-gray-100 dark:border-gray-700">
                                    <div className="bg-blue-100 dark:bg-blue-900/30 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 text-blue-600 dark:text-blue-400"><Icon name="lock" size={32} /></div>
                                    <h2 className="text-2xl font-bold mb-2">Login Necessário</h2>
                                    <p className="text-gray-500 dark:text-gray-400 text-sm">Para aceder a esta funcionalidade, precisa de criar uma conta.</p>
                                </div>
                                <div className="p-6"><AuthScreen onAuthenticate={(data) => { handleLoginSuccess(data); setShowLoginModal(false); }} onGuestAccess={() => setShowLoginModal(false)} /></div>
                            </div>
                         </div>
                    </div>
                )}
                <div className="hidden lg:flex flex-col w-64 bg-white dark:bg-gray-800 border-r border-gray-100 dark:border-gray-700 p-4 fixed top-0 left-0 h-full z-50">
                    <div className="flex items-center gap-2 mb-8 mt-4 pl-3"><div className="bg-blue-600 p-2 rounded-lg"><Icon name="zap" className="text-white w-6 h-6" /></div><h1 className="text-2xl font-extrabold tracking-tight">FazAí</h1></div>
                    <nav className="space-y-2"><NavItem name="home" icon="home" label="Início" /><NavItem name="schedule" icon="calendar" label="Agenda" /><NavItem name="chat" icon="message-square" label="Chat" /><div className="py-2"></div><NavItem name="profile" icon="user" label="Perfil" /></nav>
                    <div className="mt-auto pt-4 border-t border-gray-100 dark:border-gray-700">
                        <div className="flex items-center justify-between px-2"><span className="text-sm font-medium">Modo Escuro</span><ToggleSwitch checked={darkMode} onChange={setDarkMode} /></div>
                        {isAuthenticated ? <button onClick={() => signOut(auth)} className="w-full mt-4 flex items-center gap-2 px-2 py-2 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"><Icon name="log-out" size={18} /> Sair</button> : <button onClick={() => setShowLoginModal(true)} className="w-full mt-4 flex items-center gap-2 px-2 py-2 text-sm text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors font-bold"><Icon name="log-in" size={18} /> Entrar</button>}
                    </div>
                </div>
                <div className="lg:ml-64">
                    <header className={`bg-white dark:bg-gray-800 px-5 pt-12 pb-4 sticky top-0 z-40 border-b border-gray-100 dark:border-gray-700 shadow-sm ${activeService ? 'hidden' : 'lg:hidden'}`}><div className="flex justify-between items-center"><div className="flex items-center gap-2"><div className="bg-blue-600 p-1.5 rounded-lg"><Icon name="zap" className="text-white w-5 h-5" /></div><h1 className="text-xl font-extrabold tracking-tight">FazAí</h1></div><button className="bg-gray-100 dark:bg-gray-700 p-2 rounded-full" onClick={() => setDarkMode(!darkMode)}><Icon name={darkMode ? "sun" : "moon"} size={20} /></button></div></header>
                    <main className={`max-w-7xl mx-auto pb-28 min-h-screen ${activeService ? 'p-0' : 'lg:p-6'}`}>{renderContent()}</main>
                </div>
                {!activeService && (
                    <div className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t border-gray-100 dark:border-gray-700 pb-safe pt-2 px-6 flex justify-around items-center z-50 h-20 safe-area-bottom lg:hidden">
                        {[{ name: 'home', icon: 'home', label: 'Início' }, { name: 'schedule', icon: 'calendar', label: 'Agenda' }, { name: 'chat', icon: 'message-square', label: 'Chat' }, { name: 'profile', icon: 'user', label: 'Perfil' }].map(item => (
                            <button key={item.name} onClick={() => { if (['schedule', 'chat', 'profile'].includes(item.name)) requireAuth(() => { setCurrentTab(item.name); setProfileView('main'); }); else { setCurrentTab(item.name); if (item.name === 'home') setSearchTerm(''); } }} className={`flex flex-col items-center gap-1 p-2 transition-colors ${currentTab === item.name ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500'}`}><Icon name={item.icon} size={24} /><span className="text-[10px] font-bold">{item.label}</span></button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default App;
