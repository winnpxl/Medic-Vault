import { Outlet, NavLink, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
export function AppLayout() {
  const { user, signOut } = useAuth();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const links = [['/app','Dashboard'],['/app/patients','My record'],['/app/settings','My profile'],['/app/activity','Activity']];
  async function logout() { setBusy(true); try { await signOut(); cache.clear(); navigate('/login', {replace:true}); } catch { setMessage('Unable to sign out. Try again.'); } finally { setBusy(false); } }
  return <div className="flex h-full min-h-0 bg-navy-950 text-white"><aside className="hidden lg:flex w-60 shrink-0 border-r border-white/10 p-5 flex-col gap-5"><a href="/app" className="text-xl font-bold">Medic Vault</a><nav aria-label="Main navigation" className="space-y-2">{links.map(([to,label])=><NavLink end to={to} key={to} className={({isActive})=>`block rounded-lg px-4 py-3 ${isActive ? 'bg-orange-primary/15 text-orange-primary' : 'hover:bg-white/5'}`}>{label}</NavLink>)}</nav><div className="mt-auto flex items-center gap-3">{user?.photoData && <img src={user.photoData} alt="" className="w-10 h-10 rounded-full object-cover" />}<span className="truncate">{user?.displayName || user?.email}</span></div><button className="btn-secondary" disabled={busy} onClick={logout}>{busy ? 'Signing out…' : 'Sign out'}</button></aside>
    <main className="min-w-0 flex-1 overflow-auto pb-24 lg:pb-0"><div className="lg:hidden flex justify-between items-center p-4 border-b border-white/10"><span className="font-bold">Medic Vault</span><button disabled={busy} className="btn-secondary" onClick={logout}>Sign out</button></div>{message && <p role="status" className="p-4">{message}</p>}<Outlet /></main>
    <nav aria-label="Mobile navigation" className="lg:hidden fixed bottom-0 inset-x-0 flex justify-around bg-navy-900 border-t border-white/10 z-40">{links.map(([to,label])=><NavLink end key={to} to={to} className={({isActive})=>`px-4 py-4 ${isActive ? 'text-orange-primary' : ''}`}>{label}</NavLink>)}</nav></div>;
}
