import { DropdownField } from '../components/common/DropdownField';
import { CaretDown } from '@phosphor-icons/react';
import { AppLayout } from './AppLayout';
import { OrganizationConsole } from './OrganizationConsole';
import { VerifyEmail } from '../components/auth/VerifyEmail';
import { useState, type ReactNode } from 'react';
import { WorkspaceContext } from './WorkspaceContext';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { workspaceRequest, type Workspace } from '../api/workspaces';
import { useLocation, useNavigate } from 'react-router';
export function WorkspaceGate({ children }: { children?: ReactNode }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  function go(path: string) { setSetup(false); navigate(path); }
  const [selected, setSelected] = useState(() => sessionStorage.getItem(`workspace:${user?.uid}`) || '');
  const [setup, setSetup] = useState(() => sessionStorage.getItem('account-intent') === 'organization');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [verifiedUid, setVerifiedUid] = useState<string>();
  const verified = !!user && (user.emailVerified === true || verifiedUid === user.uid);
  const query = useQuery({ enabled: verified, queryKey: ['workspaces', user?.uid], queryFn: () => workspaceRequest<Workspace[]>('/workspaces'), retry: 1, refetchOnWindowFocus: 'always' });
  const workspace = query.data?.find(w => w.id === selected) || query.data?.find(w => w.kind === 'personal');
  function openPersonal() {
    const personal = query.data?.find(w => w.kind === 'personal');
    if (!personal) return;
    setSelected(personal.id);
    sessionStorage.setItem(`workspace:${user?.uid}`, personal.id);
    go('/app');
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try { const ws = await workspaceRequest<Workspace>('/workspaces/organizations', 'POST', fields); await query.refetch(); setSelected(ws.id); sessionStorage.setItem(`workspace:${user?.uid}`, ws.id); setSetup(false); sessionStorage.removeItem('account-intent'); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  if (!verified) return <VerifyEmail onVerified={setVerifiedUid} />;
  if (query.isPending || query.isError) return <main className="mv-auth">
    <section className="auth-verification">
      <img src="/logo.png" alt="Medic Vault" width="46" height="46" />
      {query.isPending ? <p role="status">Opening your workspace…</p> : <>
        <h1>Workspace unavailable</h1>
        <p role="alert">{query.error.message}</p>
        <button className="auth-action" onClick={() => query.refetch()}>Retry</button>
      </>}
      <button className="auth-link" onClick={() => signOut()}>Sign out</button>
    </section>
  </main>;
  return <WorkspaceContext.Provider value={workspace || null}><div className="workspace-root flex flex-col h-dvh bg-navy-950 text-white">
    <details className="workspace-tools"><summary><span>Medic Vault</span><span>{workspace?.name || 'Workspace'} <CaretDown className="inline ml-2 opacity-50" size={14} aria-hidden="true" /></span></summary><div className="workspace-switcher flex flex-wrap items-center gap-3">
      <label htmlFor="workspace">Workspace</label><DropdownField id="workspace" className="input-field !w-auto max-w-full" value={workspace?.id || ''} onChange={e => {
        const next = e.target.value;
        setSelected(next);
        sessionStorage.setItem(`workspace:${user?.uid}`, next);
        go('/app');
      }}>
        {query.data?.map(w => <option key={w.id} value={w.id}>{w.name} · {w.kind === 'personal' ? 'Personal' : 'Organization'} · {w.role}</option>)}
      </DropdownField>{workspace?.kind === 'organization' && <button className="btn-secondary" onClick={openPersonal}>Personal workspace</button>}<button className="btn-secondary" onClick={() => { setSetup(!setup); sessionStorage.removeItem('account-intent'); }}>{setup ? 'Cancel setup' : 'Set up an organization'}</button><button className="btn-secondary" onClick={() => go('/app/settings')}>My profile</button><button className="btn-secondary" onClick={() => go('/app/join')}>Join organization</button>{workspace?.kind === 'organization' && <button className="btn-secondary" onClick={() => go('/app/organization')}>Organization & members</button>}
      {workspace?.identityDemo && <button className="btn-secondary" onClick={event => {
        event.currentTarget.closest('details')?.removeAttribute('open');
        go('/app/professional');
      }}>Professional profile</button>}
    </div></details>
    {setup ? <AppLayout> <form onSubmit={submit} className="workspace-page page-setup space-y-5 overflow-auto"><h1 className="text-2xl font-bold">Hospital, clinic, or health institution</h1><p className="text-gray-400">Your personal account stays separate. These details are saved as a pending organization submission. Manual review is not instant. Member and patient access are not activated while review operations are being prepared.</p>
      {[['name','Organization name'],['country','Country'],['locality','City or locality'],['contactEmail','Organization contact email'],['authority','Your role and authority to set up this institution']].map(([name,label]) => <label className="block" key={name}>{label}<input name={name} required minLength={name === 'authority' ? 10 : 2} maxLength={name === 'authority' ? 1000 : 160} type={name === 'contactEmail' ? 'email' : 'text'} className="input-field mt-1" /></label>)}
      <label className="block">Institution type<DropdownField name="institutionType" className="input-field"><option>Hospital</option><option>Clinic</option><option>Other health institution</option></DropdownField></label>
      <p role="alert">{error}</p><button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save organization for review'}</button>
    </form></AppLayout> : workspace?.kind === 'organization' && !location.pathname.endsWith('/settings') && !location.pathname.endsWith('/join') && !(workspace.identityDemo && location.pathname === '/app/professional') && (workspace.status !== 'active' || location.pathname.endsWith('/organization')) ? <AppLayout><OrganizationConsole key={workspace.id} workspace={workspace} refresh={() => query.refetch()} /></AppLayout> : <div className="flex-1 min-h-0" key={workspace?.id}>{children ?? <AppLayout openPersonal={openPersonal} />}</div>}
  </div></WorkspaceContext.Provider>;
}
