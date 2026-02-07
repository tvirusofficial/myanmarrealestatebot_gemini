
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { 
  LayoutDashboard, 
  Home, 
  BookOpen, 
  MessageSquare, 
  Users, 
  Settings, 
  Plus, 
  Search, 
  Trash2, 
  CheckCircle, 
  XCircle,
  MapPin,
  Database,
  AlertCircle,
  Send,
  Sparkles,
  RefreshCw,
  Loader2,
  Bell,
  Terminal,
  Copy,
  Check,
  Code2,
  Cpu,
  Globe,
  MoreVertical
} from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleGenAI } from "@google/genai";

// --- Types ---
interface Listing {
  id: number;
  title: string;
  location: string;
  price: string;
  description: string;
  is_available: boolean;
  media_url?: string;
  created_at?: string;
}

interface KnowledgeBaseEntry {
  id: number;
  content: string;
}

interface MissingQuestion {
  id: number;
  question: string;
  created_at: string;
}

interface TelegramUser {
  chat_id: number;
  username: string;
  first_name: string;
  updated_at: string;
}

interface ChatMessage {
  role: 'user' | 'bot';
  text: string;
  timestamp: Date;
}

// --- Main Admin App ---
const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [sbUrl, setSbUrl] = useState(localStorage.getItem('SB_URL') || '');
  const [sbKey, setSbKey] = useState(localStorage.getItem('SB_KEY') || '');
  const [isConnected, setIsConnected] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [copiedType, setCopiedType] = useState<string | null>(null);
  
  // Data State
  const [listings, setListings] = useState<Listing[]>([]);
  const [knowledge, setKnowledge] = useState<KnowledgeBaseEntry[]>([]);
  const [missingQs, setMissingQs] = useState<MissingQuestion[]>([]);
  const [botUsers, setBotUsers] = useState<TelegramUser[]>([]);
  const [stats, setStats] = useState({ listings: 0, users: 0, gaps: 0 });

  // UI State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newListing, setNewListing] = useState({ title: '', location: '', price: '', description: '', media_url: '' });

  // Playground State
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [userInput, setUserInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const supabase = useMemo(() => {
    if (!sbUrl || !sbKey) return null;
    try { return createClient(sbUrl, sbKey); } catch (e) { return null; }
  }, [sbUrl, sbKey]);

  const fetchData = async () => {
    if (!supabase) return;
    setIsRefreshing(true);
    try {
      const [l, k, m, u] = await Promise.all([
        supabase.from('listings').select('*').order('created_at', { ascending: false }),
        supabase.from('knowledge_base').select('*'),
        supabase.from('missing_questions').select('*').order('created_at', { ascending: false }),
        supabase.from('telegram_users').select('*').order('updated_at', { ascending: false })
      ]);
      setListings(l.data || []);
      setKnowledge(k.data || []);
      setMissingQs(m.data || []);
      setBotUsers(u.data || []);
      setStats({ listings: l.data?.length || 0, users: u.data?.length || 0, gaps: m.data?.length || 0 });
      setIsConnected(true);
    } catch (err) {
      setIsConnected(false);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (sbUrl && sbKey) fetchData();
  }, [sbUrl, sbKey]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory]);

  const saveConfig = () => {
    localStorage.setItem('SB_URL', sbUrl);
    localStorage.setItem('SB_KEY', sbKey);
    fetchData();
  };

  const deleteItem = async (table: string, id: number) => {
    if (!supabase || !confirm("Delete item permanently?")) return;
    await supabase.from(table).delete().eq('id', id);
    fetchData();
  };

  const handleAddListing = async () => {
    if (!supabase) return;
    const { error } = await supabase.from('listings').insert([newListing]);
    if (!error) {
      setShowAddModal(false);
      setNewListing({ title: '', location: '', price: '', description: '', media_url: '' });
      fetchData();
    }
  };

  const trainAI = async (id: number, content: string) => {
    if (!supabase || !content) return;
    await supabase.from('knowledge_base').insert([{ content }]);
    await supabase.from('missing_questions').delete().eq('id', id);
    fetchData();
  };

  const copyCode = (code: string, type: string) => {
    navigator.clipboard.writeText(code);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  // Bot Simulation Logic for Playground
  const runSimulation = async () => {
    if (!userInput.trim()) return;
    const currentInput = userInput;
    setUserInput('');
    setChatHistory(prev => [...prev, { role: 'user', text: currentInput, timestamp: new Date() }]);
    setIsThinking(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const context = `
        FAQ: ${knowledge.map(k => k.content).join("\n")}
        LISTINGS: ${listings.map(l => `${l.title} in ${l.location} at ${l.price}`).join("\n")}
      `;

      const res = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: currentInput,
        config: {
          systemInstruction: `You are VibeEstate AI. Use ONLY context: ${context}. If info missing, say contact agent at +959777123456.`,
          temperature: 0.1
        }
      });

      setChatHistory(prev => [...prev, { role: 'bot', text: res.text || "...", timestamp: new Date() }]);
    } catch (e) {
      setChatHistory(prev => [...prev, { role: 'bot', text: "Simulator Error: API Key missing or invalid.", timestamp: new Date() }]);
    } finally {
      setIsThinking(false);
    }
  };

  // --- Components ---
  const NavItem = ({ id, icon: Icon, label, count }: any) => (
    <button
      onClick={() => setActiveTab(id)}
      className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl transition-all ${
        activeTab === id ? 'bg-amber-500 text-slate-950 font-bold shadow-xl shadow-amber-500/20' : 'text-slate-400 hover:text-white hover:bg-white/5'
      }`}
    >
      <div className="flex items-center gap-3">
        <Icon size={18} />
        <span className="text-sm">{label}</span>
      </div>
      {count > 0 && <span className={`text-[10px] px-2 py-0.5 rounded-full ${activeTab === id ? 'bg-slate-950 text-white' : 'bg-red-500 text-white'}`}>{count}</span>}
    </button>
  );

  return (
    <div className="flex h-screen bg-slate-950 text-slate-200">
      {/* Sidebar */}
      <aside className="w-64 border-r border-white/5 p-6 flex flex-col gap-8 bg-slate-950/50 backdrop-blur-xl shrink-0">
        <div className="flex items-center gap-3 px-2">
          <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/30">
            <Home className="text-slate-950" size={20} />
          </div>
          <span className="font-black text-xl tracking-tight">VibeEstate</span>
        </div>

        <nav className="flex-1 space-y-1">
          <NavItem id="overview" icon={LayoutDashboard} label="Overview" />
          <NavItem id="listings" icon={Home} label="Listings" />
          <NavItem id="knowledge" icon={BookOpen} label="AI Brain" />
          <NavItem id="gaps" icon={MessageSquare} label="Gaps" count={missingQs.length} />
          <NavItem id="users" icon={Users} label="Users" />
          <NavItem id="playground" icon={Sparkles} label="Playground" />
          <NavItem id="deploy" icon={Terminal} label="Deploy" />
        </nav>

        <div className="space-y-4 pt-6 border-t border-white/5">
          <NavItem id="settings" icon={Settings} label="Connectivity" />
          <div className="p-4 bg-slate-900/50 rounded-2xl border border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 shadow-[0_0_10px_#10b981]' : 'bg-red-500'}`} />
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{isConnected ? 'Online' : 'Offline'}</span>
            </div>
            <button onClick={fetchData} className="text-slate-500 hover:text-white transition-colors">
              <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto p-12">
        <AnimatePresence mode="wait">
          {!isConnected && activeTab !== 'settings' ? (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto">
              <div className="w-20 h-20 bg-white/5 rounded-3xl flex items-center justify-center mb-8 border border-white/10"><Database className="text-amber-500" size={40} /></div>
              <h2 className="text-3xl font-black mb-4">Connect to Engine</h2>
              <p className="text-slate-500 mb-8 leading-relaxed">Enter your Supabase credentials to sync with the property database and AI brain.</p>
              <button onClick={() => setActiveTab('settings')} className="bg-amber-500 text-slate-950 px-10 py-4 rounded-2xl font-black shadow-2xl hover:scale-105 transition-transform">Configure Connection</button>
            </motion.div>
          ) : (
            <motion.div key={activeTab} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-12 pb-20">
              {activeTab === 'overview' && (
                <div className="space-y-12">
                  <header>
                    <h1 className="text-5xl font-black tracking-tighter">Command Center</h1>
                    <p className="text-slate-500 mt-2 text-lg">Real-time status of your Myanmar real estate operation.</p>
                  </header>

                  <div className="grid grid-cols-3 gap-6">
                    {[
                      { label: 'Active Listings', value: stats.listings, color: 'blue' },
                      { label: 'Total Bot Users', value: stats.users, color: 'purple' },
                      { label: 'Unresolved Gaps', value: stats.gaps, color: 'red' }
                    ].map(s => (
                      <div key={s.label} className="bg-slate-900/40 border border-white/5 p-8 rounded-3xl backdrop-blur-sm group hover:border-amber-500/20 transition-all">
                        <span className="text-xs font-black uppercase tracking-widest text-slate-500">{s.label}</span>
                        <div className="text-5xl font-black mt-2 tracking-tighter">{s.value}</div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-8">
                    <div className="bg-slate-900/40 border border-white/5 p-8 rounded-3xl space-y-6">
                      <div className="flex justify-between items-center"><h3 className="font-black text-xl">Recent Listings</h3><button onClick={()=>setActiveTab('listings')} className="text-amber-500 text-xs font-black uppercase">View All</button></div>
                      <div className="space-y-3">
                        {listings.slice(0, 5).map(l => (
                          <div key={l.id} className="flex items-center gap-4 p-3 rounded-xl bg-white/5">
                            <div className="w-10 h-10 rounded-lg bg-slate-800 overflow-hidden"><img src={l.media_url || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=100'} className="w-full h-full object-cover" /></div>
                            <div className="flex-1"><h4 className="font-bold text-sm truncate">{l.title}</h4><p className="text-[10px] text-slate-500 uppercase">{l.location} • {l.price}</p></div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="bg-slate-900/40 border border-white/5 p-8 rounded-3xl space-y-6">
                      <div className="flex justify-between items-center"><h3 className="font-black text-xl">Latest Users</h3><button onClick={()=>setActiveTab('users')} className="text-amber-500 text-xs font-black uppercase">View All</button></div>
                      <div className="space-y-3">
                        {botUsers.slice(0, 5).map(u => (
                          <div key={u.chat_id} className="flex items-center gap-4 p-3 rounded-xl bg-white/5">
                            <div className="w-8 h-8 rounded-full bg-amber-500 flex items-center justify-center text-slate-950 font-black text-xs">{u.first_name?.[0] || 'U'}</div>
                            <div className="flex-1"><h4 className="font-bold text-sm">@{u.username || 'unknown'}</h4><p className="text-[10px] text-slate-500 uppercase">Active {new Date(u.updated_at).toLocaleDateString()}</p></div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'listings' && (
                <div className="space-y-10">
                  <header className="flex justify-between items-end">
                    <div><h2 className="text-4xl font-black">Inventory Engine</h2><p className="text-slate-500">Add and manage properties available to the bot.</p></div>
                    <button onClick={() => setShowAddModal(true)} className="bg-amber-500 text-slate-950 px-8 py-4 rounded-2xl font-black flex items-center gap-2 shadow-xl shadow-amber-500/20"><Plus size={20} /> New Listing</button>
                  </header>
                  <div className="grid grid-cols-3 gap-8">
                    {listings.map(l => (
                      <div key={l.id} className="bg-slate-900 border border-white/5 rounded-3xl overflow-hidden group hover:border-amber-500/50 transition-all">
                        <div className="aspect-video relative overflow-hidden"><img src={l.media_url || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=600'} className="w-full h-full object-cover transition-transform group-hover:scale-110" /><div className="absolute top-4 right-4 bg-amber-500 text-slate-950 text-[10px] font-black px-3 py-1 rounded-full uppercase">{l.price}</div></div>
                        <div className="p-6 space-y-4">
                          <h3 className="text-xl font-bold">{l.title}</h3>
                          <div className="flex items-center gap-2 text-slate-500 text-xs font-bold"><MapPin size={14} /> {l.location}</div>
                          <p className="text-sm text-slate-400 line-clamp-2 leading-relaxed">{l.description}</p>
                          <div className="flex gap-2 pt-4 border-t border-white/5">
                            <button className="flex-1 py-2 bg-white/5 rounded-xl text-xs font-black uppercase hover:bg-white/10">Edit</button>
                            <button onClick={() => deleteItem('listings', l.id)} className="p-2 bg-red-500/10 text-red-500 rounded-xl hover:bg-red-500 hover:text-white"><Trash2 size={16} /></button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'knowledge' && (
                <div className="max-w-3xl mx-auto space-y-10">
                  <header><h2 className="text-4xl font-black">AI FAQ & Memory</h2><p className="text-slate-500">Specific rules and facts the bot must remember.</p></header>
                  <div className="bg-slate-900 p-8 rounded-3xl border border-white/5 space-y-4">
                    <textarea id="brainInput" className="w-full h-32 bg-slate-950 border border-white/10 rounded-2xl p-4 outline-none focus:border-amber-500/50" placeholder="e.g. Our main office is located in Sule Square, Yangon. Open 9am-5pm." />
                    <button onClick={() => {const el = document.getElementById('brainInput') as any; trainAI(0, el.value); el.value='';}} className="bg-amber-500 text-slate-950 px-8 py-3 rounded-xl font-black">Add to Memory</button>
                  </div>
                  <div className="space-y-3">
                    {knowledge.map(k => (
                      <div key={k.id} className="p-6 bg-slate-900/50 border border-white/5 rounded-2xl flex justify-between items-start group">
                        <p className="text-slate-400 italic font-medium leading-relaxed">"{k.content}"</p>
                        <button onClick={() => deleteItem('knowledge_base', k.id)} className="text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={18} /></button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'gaps' && (
                <div className="max-w-3xl mx-auto space-y-10">
                  <header><h2 className="text-4xl font-black italic tracking-tighter">Knowledge Gaps</h2><p className="text-slate-500">Unanswered user questions logged from the bot.</p></header>
                  <div className="space-y-6">
                    {missingQs.map(q => (
                      <div key={q.id} className="bg-slate-900 border-l-4 border-amber-500 p-8 rounded-3xl space-y-6 shadow-2xl">
                        <h4 className="text-2xl font-black italic">"{q.question}"</h4>
                        <div className="flex gap-3">
                          <input id={`ans-${q.id}`} className="flex-1 bg-slate-950 border border-white/10 rounded-2xl px-6 py-4 outline-none" placeholder="Provide the official answer..." />
                          <button onClick={() => {const el = document.getElementById(`ans-${q.id}`) as any; trainAI(q.id, el.value);}} className="bg-amber-500 text-slate-950 px-8 py-4 rounded-2xl font-black">Train Bot</button>
                        </div>
                      </div>
                    ))}
                    {missingQs.length === 0 && <div className="p-32 text-center text-slate-700 font-black uppercase tracking-[1em]">Inbox Zero</div>}
                  </div>
                </div>
              )}

              {activeTab === 'settings' && (
                <div className="max-w-xl mx-auto space-y-10 py-10">
                  <header className="text-center"><div className="w-20 h-20 bg-amber-500 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl"><Settings className="text-slate-950" size={32} /></div><h2 className="text-4xl font-black">System Connectivity</h2></header>
                  <div className="bg-slate-900 border border-white/5 p-10 rounded-[3rem] space-y-8">
                    <div className="space-y-2"><label className="text-[10px] font-black uppercase text-slate-500 tracking-widest px-1">Supabase Project URL</label><input type="text" value={sbUrl} onChange={e=>setSbUrl(e.target.value)} className="w-full bg-slate-950 border border-white/10 rounded-2xl p-5 outline-none focus:border-amber-500" /></div>
                    <div className="space-y-2"><label className="text-[10px] font-black uppercase text-slate-500 tracking-widest px-1">Anon / Service Key</label><input type="password" value={sbKey} onChange={e=>setSbKey(e.target.value)} className="w-full bg-slate-950 border border-white/10 rounded-2xl p-5 outline-none focus:border-amber-500" /></div>
                    <button onClick={saveConfig} className="w-full bg-white text-slate-950 py-5 rounded-2xl font-black text-lg hover:bg-amber-500 transition-colors">Sync Engine</button>
                  </div>
                </div>
              )}

              {activeTab === 'playground' && (
                <div className="h-full flex flex-col space-y-8 max-w-4xl mx-auto">
                  <header><h2 className="text-4xl font-black italic tracking-tighter">AI Playground</h2><p className="text-slate-500">Simulate how the Gemini 3 Flash model responds to users.</p></header>
                  <div className="flex-1 bg-slate-900 border border-white/5 rounded-[3rem] overflow-hidden flex flex-col min-h-[500px]">
                    <div className="flex-1 p-10 overflow-auto space-y-4">
                      {chatHistory.map((m, i) => (
                        <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[80%] p-5 rounded-3xl ${m.role === 'user' ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-slate-800 italic text-slate-200'}`}>{m.text}</div>
                        </div>
                      ))}
                      {isThinking && <div className="text-amber-500 text-[10px] font-black uppercase animate-pulse">Gemini is thinking...</div>}
                      <div ref={chatEndRef} />
                    </div>
                    <div className="p-8 bg-slate-950/50 border-t border-white/5">
                      <div className="flex gap-4"><input value={userInput} onChange={e=>setUserInput(e.target.value)} onKeyDown={e=>e.key === 'Enter' && runSimulation()} placeholder="Ask about properties..." className="flex-1 bg-slate-900 border border-white/10 rounded-2xl px-6 py-4 outline-none" /><button onClick={runSimulation} className="bg-amber-500 text-slate-950 p-4 rounded-2xl"><Send size={24} /></button></div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'deploy' && (
                <div className="max-w-4xl mx-auto space-y-12">
                   <header><h2 className="text-4xl font-black">Production Roadmap</h2><p className="text-slate-500">Deploy your bot engine to the cloud.</p></header>
                   <div className="grid grid-cols-2 gap-8">
                      <div className="bg-slate-900 border border-white/5 p-8 rounded-3xl space-y-6">
                        <h3 className="text-xl font-bold flex items-center gap-2"><Database className="text-amber-500" /> 1. Database Setup</h3>
                        <p className="text-xs text-slate-500 leading-relaxed">Run the following SQL in your Supabase Dashboard to create the necessary tables for CRM, Inventory, and AI Logs.</p>
                        <button onClick={()=>copyCode(`-- SQL Schema\nCREATE TABLE listings (...);`, 'sql')} className="w-full py-4 bg-white/5 rounded-2xl font-black text-xs uppercase hover:bg-white/10 flex items-center justify-center gap-2">{copiedType === 'sql' ? <Check size={16}/> : <Copy size={16}/>} Copy SQL Script</button>
                      </div>
                      <div className="bg-slate-900 border border-white/5 p-8 rounded-3xl space-y-6">
                        <h3 className="text-xl font-bold flex items-center gap-2"><Cpu className="text-amber-500" /> 2. Edge Function</h3>
                        <p className="text-xs text-slate-500 leading-relaxed">Copy the logic from your index.ts file and deploy it as a Supabase Edge Function to handle Telegram events.</p>
                        <button onClick={()=>copyCode(`import { serve } from "...";`, 'ts')} className="w-full py-4 bg-white/5 rounded-2xl font-black text-xs uppercase hover:bg-white/10 flex items-center justify-center gap-2">{copiedType === 'ts' ? <Check size={16}/> : <Copy size={16}/>} Copy Backend Code</button>
                      </div>
                   </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Add Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={()=>setShowAddModal(false)} className="absolute inset-0 bg-slate-950/80 backdrop-blur-xl" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-slate-900 border border-white/10 rounded-[3rem] p-12 max-w-2xl w-full relative z-10 shadow-2xl">
              <h3 className="text-3xl font-black mb-10">New Property Listing</h3>
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <input placeholder="Property Title" onChange={e=>setNewListing({...newListing, title: e.target.value})} className="bg-slate-950 border border-white/10 p-4 rounded-xl outline-none" />
                  <input placeholder="Location (e.g. Kamayut)" onChange={e=>setNewListing({...newListing, location: e.target.value})} className="bg-slate-950 border border-white/10 p-4 rounded-xl outline-none" />
                </div>
                <input placeholder="Price (e.g. $1,200/mo)" onChange={e=>setNewListing({...newListing, price: e.target.value})} className="w-full bg-slate-950 border border-white/10 p-4 rounded-xl outline-none" />
                <input placeholder="Image URL (Unsplash/Imgur)" onChange={e=>setNewListing({...newListing, media_url: e.target.value})} className="w-full bg-slate-950 border border-white/10 p-4 rounded-xl outline-none" />
                <textarea placeholder="Full Description..." onChange={e=>setNewListing({...newListing, description: e.target.value})} className="w-full h-32 bg-slate-950 border border-white/10 p-4 rounded-xl outline-none resize-none" />
                <div className="flex gap-4 pt-4">
                  <button onClick={handleAddListing} className="flex-1 bg-amber-500 text-slate-950 py-4 rounded-2xl font-black text-lg">Publish Listing</button>
                  <button onClick={()=>setShowAddModal(false)} className="px-10 py-4 bg-white/5 rounded-2xl font-black text-slate-500">Cancel</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

// --- Render ---
const root = document.getElementById('root');
if (root) {
  createRoot(root).render(<AdminDashboard />);
}
