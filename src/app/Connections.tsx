import { useEffect, useState } from 'react';
import { Navigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowsClockwise, Buildings, EnvelopeSimple, LockSimple } from '@phosphor-icons/react';
import type { ChartConnection, ConnectionState, ProviderConnection } from '../../shared/connections';
import { useAuth } from '../contexts/AuthContext';
import { workspaceRequest } from '../api/workspaces';
import { accessLost, RequestError } from '../api/recordErrors';
import { useWorkspace } from './WorkspaceContext';
import './connections.css';

const labels: Record<ConnectionState, string> = {
  invited: 'Invitation', review: 'Help requested', confirmed: 'Identity check pending',
  connected: 'Connected', expired: 'Expired', unavailable: 'Unavailable',
};

function useConnections<T>(uid: string, path: string, onAccessLost?: () => void) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const query = useQuery({
    queryKey: ['connections', uid, path],
    queryFn: ({ signal }) => workspaceRequest<T>(path, 'GET', undefined, signal),
    gcTime: 0, staleTime: 0, retry: false, refetchOnWindowFocus: 'always',
  });
  useEffect(() => {
    if (accessLost(query.error)) onAccessLost?.();
  }, [query.error, onAccessLost]);
  const busy = saving || query.isFetching;
  async function submit(body: object, id?: string) {
    if (busy) return;
    setSaving(true);
    setMessage('');
    try {
      await workspaceRequest(id ? path + '/' + encodeURIComponent(id) : path, 'POST', body);
    } catch (error) {
      if (error instanceof RequestError && [401, 403].includes(error.status)) onAccessLost?.();
      setMessage(error instanceof RequestError ? error.message : 'Could not verify the change. Check the status and retry.');
    } finally {
      await query.refetch();
      setSaving(false);
    }
  }
  const refresh = <button className="connection-refresh" disabled={busy} onClick={() => {
    setMessage('');
    void query.refetch();
  }}><ArrowsClockwise size={16} aria-hidden />Refresh</button>;
  const waiting = query.isPending || (query.isFetching && !query.isFetchedAfterMount);
  const feedback = query.isError ? <p role="alert">Could not load connections. Refresh to try again.</p>
    : waiting ? <p role="status">Checking invitations…</p>
    : message ? <p role="alert">{message}</p> : saving && <p role="status">Saving…</p>;
  return { data: query.isSuccess && !waiting ? query.data : undefined, submit, feedback, busy, refresh };
}

function State({ value }: { value: ConnectionState }) {
  return <span role="status" className={'connection-state is-' + value}>{labels[value]}</span>;
}

function expiry(date: string) {
  return new Date(date).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function ProvidersPage() {
  const ws = useWorkspace();
  const { user } = useAuth();
  if (!ws?.identityDemo || ws.kind !== 'personal' || !user) return <Navigate to="/app" replace />;
  return <Inbox key={user.uid} uid={user.uid} email={user.email || ''} />;
}

function Inbox({ uid, email }: { uid: string; email: string }) {
  const { data, submit, feedback, busy, refresh } = useConnections<ProviderConnection[]>(uid, '/me/connections');
  return <section className="workspace-page providers">
    <header className="connection-title">
      <h1>Providers</h1><p>Clinic invitations for <strong>{email}</strong></p>
      {refresh}
    </header>
    <aside className="connection-note"><LockSimple size={18} aria-hidden />
      <p>Local demo · Connecting keeps your records separate. No files are shared.</p>
    </aside>
    {feedback}
    {data?.length === 0 && <article className="glass-card connection-empty">
      <EnvelopeSimple size={32} aria-hidden /><h2>No clinic invitations</h2>
      <p>Ask the clinic to use your verified email address, then refresh this page.</p>
    </article>}
    {data?.map(item => <Provider key={item.id + item.status} item={item} busy={busy}
      respond={action => submit({ action }, item.id)} />)}
  </section>;
}

function Provider({ item, busy, respond }: {
  item: ProviderConnection; busy: boolean; respond: (action: 'review' | 'confirm' | 'withdraw') => void;
}) {
  const [preview, setPreview] = useState(false);
  const { status, clinic, location } = item;
  const removeLabel = status === 'connected' ? 'Disconnect' : status === 'invited' ? 'Decline invitation' : 'Remove request';
  return <article className="glass-card connection-card">
    <div className="connection-line">
      <div className="connection-clinic"><Buildings size={26} aria-hidden />
        <div><h2>{clinic}</h2>{location && <p>{location}</p>}</div>
      </div>
      <State value={status} />
    </div>
    {status === 'invited' && (preview ? <div className="connection-preview">
      <h3>Is this your clinic?</h3>
      <p>Only confirm if you expected this invitation. The clinic will see your reply and must check your identity before linking your account.</p>
      <p>Unsure? Ask the clinic to check the details and send a fresh invitation.</p>
    </div> : <p>This clinic wants to connect its chart to your account. Expires {expiry(item.expiresAt)}.</p>)}
    {status === 'review' && <p>Contact the clinic using a number you trust. Ask for a fresh invitation once the details are clear.</p>}
    {status === 'confirmed' && <p>The clinic needs to check your identity by {expiry(item.expiresAt)}. You can withdraw while you wait.</p>}
    {status === 'connected' && <p>Your account is linked to this clinic. Disconnecting leaves both records unchanged.</p>}
    {['expired', 'unavailable'].includes(status) && <p>Contact the clinic to check the details before requesting a new invitation.</p>}
    <div className="connection-actions">
      {status === 'invited' && (preview ? <>
        <button className="btn-primary" disabled={busy} onClick={() => respond('confirm')}>Confirm invitation</button>
        <button className="btn-secondary" disabled={busy} onClick={() => respond('review')}>Ask clinic to check</button>
        <button disabled={busy} onClick={() => setPreview(false)}>Back</button>
      </> : <button className="btn-primary" disabled={busy} onClick={() => setPreview(true)}>Review invitation</button>)}
      {!preview && <button className="btn-secondary" disabled={busy} onClick={() => {
        if (window.confirm(removeLabel + ' for ' + clinic + '? A new invitation will be needed to connect.')) respond('withdraw');
      }}>{removeLabel}</button>}
    </div>
  </article>;
}

interface ChartProps {
  uid: string;
  path: string;
  version: number;
  archived: boolean;
  onAccessLost: () => void;
}

export function ChartInvitation({ uid, path, version, archived, onAccessLost }: ChartProps) {
  const { data, submit, feedback, busy, refresh } = useConnections<ChartConnection | null>(uid, path, onAccessLost);
  const [checked, setChecked] = useState('');
  if (archived && data === null) return null;
  return <section className="glass-card connection-card">
    <div className="connection-title">
      <h2>Patient connection</h2><p>Local demo · No emails or files are sent.</p>
      {refresh}
    </div>
    {feedback}
    {data === null && !archived && <form className="connection-invite" onSubmit={event => {
      event.preventDefault();
      const email = new FormData(event.currentTarget).get('email');
      void submit({ action: 'invite', email, version });
    }}>
      <label>Patient’s verified email<input type="email" name="email" className="input-field" required maxLength={254} autoComplete="off" /></label>
      <button disabled={busy} className="btn-secondary">Invite patient</button>
    </form>}
    {data && <>
      <div className="connection-line"><strong>{data.email}</strong><State value={data.status} /></div>
      {data.status === 'invited' && <p>Ask the patient to open Providers in Personal by {expiry(data.expiresAt)}.</p>}
      {data.status === 'review' && <p>The patient asked for help. Check the details with them, cancel this request and invite them again.</p>}
      {['unavailable', 'expired'].includes(data.status) && <p>Cancel this request and check the active chart before inviting again.</p>}
      {data.status === 'confirmed' && <label className="connection-check">
        <input type="checkbox" checked={checked === data.id} onChange={e => setChecked(e.target.checked ? data.id : '')} />
        I checked the patient’s identity against this chart and verified their email with them.
      </label>}
      <div className="connection-actions">
        {data.status === 'confirmed' && <button className="btn-primary" disabled={checked !== data.id || busy} onClick={() => {
          setChecked('');
          void submit({ action: 'approve', id: data.id, identityChecked: true });
        }}>Connect patient</button>}
        <button disabled={busy} className="btn-secondary" onClick={() => {
          if (!window.confirm('Remove the connection request or link for ' + data.email + '? This keeps the chart intact.')) return;
          setChecked('');
          void submit({ action: 'cancel', id: data.id });
        }}>{data.status === 'connected' ? 'Disconnect' : 'Cancel request'}</button>
      </div>
    </>}
  </section>;
}
