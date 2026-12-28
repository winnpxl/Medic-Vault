import { Outlet, NavLink, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Pulse as Activity, SquaresFour as LayoutDashboard, Heartbeat as FileHeart, UserCircle as UserRound, SignOut as LogOut, ShieldCheck, Stethoscope, Buildings as Building2, MagnifyingGlass, ArrowRight } from '@phosphor-icons/react';
import { useAuth } from '../contexts/AuthContext';
import { useWorkspace } from './WorkspaceContext';
export function AppLayout({ children, openPersonal }: { children?: ReactNode; openPersonal?: () => void }) {
  const { user, signOut } = useAuth();
  const workspace = useWorkspace();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const links = [{to:'/app',label:'Overview',icon:LayoutDashboard},{to:'/app/patients',label:workspace?.kind === 'organization' ? 'Patient registry' : 'My record',icon:FileHeart},{to:'/app/activity',label:'Activity',icon:Activity},{to:'/app/settings',label:'My profile',icon:UserRound},...(workspace?.kind === 'organization' ? [{to:'/app/organization',label:'Organization',icon:Building2}] : [])];
  if (workspace?.identityDemo && workspace.kind === 'personal') {
    links.splice(2, 0, { to: '/app/providers', label: 'Providers', icon: Building2 });
  }
  if (workspace?.identityDemo) {
    links.push({ to: '/app/professional', label: 'Professional profile', icon: Stethoscope });
  }
  const [search, setSearch] = useState('');
  async function logout() { setBusy(true); try { await signOut(); cache.clear(); navigate('/login', {replace:true}); } catch { setMessage('Unable to sign out. Try again.'); } finally { setBusy(false); } }
  return <div className="app-shell vault-shell">
    <aside className="vault-sidebar">
      <NavLink to="/app" className="vault-brand"><span className="vault-brand-mark"><ShieldCheck size={22} /></span><span>Medic Vault<span className="vault-brand-caption">Medical Cloud Services</span></span></NavLink>
      <p className="vault-nav-label">General</p>
      <nav aria-label="Main navigation" className="vault-nav">{links.map(({to,label,icon:Icon})=><NavLink end={to === '/app'} to={to} key={to} className={({isActive})=>`vault-nav-link ${isActive ? 'is-active' : ''}`}><Icon size={20} weight="regular" aria-hidden="true" />{label}</NavLink>)}</nav>
      <div className="vault-account"><span className="vault-avatar">{user?.photoData ? <img src={user.photoData} alt="" /> : (user?.displayName || user?.email || 'M').slice(0,1).toUpperCase()}</span><div><strong>{user?.displayName || 'Your account'}</strong><span>{user?.email}</span></div><button aria-label="Sign out" title="Sign out" disabled={busy} onClick={logout}><LogOut size={17} /></button></div>
    </aside>
    <main className="vault-main"><div className="vault-topbar"><form className="vault-global-search" onSubmit={event => { event.preventDefault(); navigate(`/app/patients?q=${encodeURIComponent(search)}`); }}><MagnifyingGlass size={20} aria-hidden="true" /><input aria-label="Search workspace records" placeholder="Search records by name or ID…" value={search} onChange={event => setSearch(event.target.value)} /><button aria-label="Search records" type="submit"><ArrowRight size={18} /></button></form><span className="vault-context"><ShieldCheck size={18} />{workspace?.kind === 'organization' ? 'Organization workspace' : 'Personal workspace'}</span><button className="vault-mobile-signout" aria-label="Sign out" disabled={busy} onClick={logout}><LogOut size={20} /></button></div>{message && <p role="status" className="p-4">{message}</p>}{children || <Outlet context={openPersonal} />}</main>
    <nav aria-label="Mobile navigation" className="vault-mobile-nav">{links.slice(0,4).map(({to,label,icon:Icon})=><NavLink end={to === '/app'} key={to} to={to} className={({isActive})=>isActive ? 'is-active' : ''}><Icon size={20} weight="regular" aria-hidden="true" />{label}</NavLink>)}</nav>
  </div>;
}
