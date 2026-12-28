import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useOutletContext } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowsClockwise, ArrowLeft, Certificate, CheckCircle, MinusCircle, LockSimple } from '@phosphor-icons/react';
import type { CredentialStatus, PracticeSummary, ProfessionalProfile } from '../../shared/professional';
import { useAuth } from '../contexts/AuthContext';
import { workspaceRequest } from '../api/workspaces';
import { useWorkspace } from './WorkspaceContext';
import './professional.css';

const credentials: Record<CredentialStatus, [string, string]> = {
  missing: ['No credential', 'Ask the credential reviewer how to start verification.'],
  pending: ['Under review', 'The reviewer must confirm your credential and expiry date.'],
  verified: ['Verified', ''],
  expired: ['Expired', 'Ask the credential reviewer to check your renewal.'],
  suspended: ['Suspended', 'Contact the credential reviewer before returning to practice.'],
  rejected: ['Declined', 'Contact the credential reviewer to discuss the decision.'],
};

export default function ProfessionalPage() {
  const ws = useWorkspace();
  const { user } = useAuth();
  if (!ws?.identityDemo || !user) return <Navigate to="/app" replace />;
  return <Profile key={user.uid} uid={user.uid} initialPractice={ws.kind === 'organization' ? ws.id : ''} />;
}

function Profile({ uid, initialPractice }: { uid: string; initialPractice: string }) {
  const openPersonal = useOutletContext<() => void>();
  const [selected, setSelected] = useState(initialPractice);
  const query = useQuery({
    queryKey: ['professional', uid],
    queryFn: ({ signal }) => workspaceRequest<ProfessionalProfile>('/me/professional', 'GET', undefined, signal),
    retry: false, gcTime: 0, staleTime: 0, refetchOnWindowFocus: 'always',
  });
  const data = query.isSuccess && !query.isFetching ? query.data : undefined;
  const practice = selected ? data?.practices.find(p => p.id === selected) : data?.practices[0];
  useEffect(() => {
    if (!selected && practice) setSelected(practice.id);
  }, [practice, selected]);
  const [label, guidance] = data ? credentials[data.credential] : ['', ''];

  return <section className="workspace-page professional">
    <button className="pro-link" onClick={openPersonal}><ArrowLeft aria-hidden />Return to Personal</button>
    <header>
      <h1>Professional profile</h1>
      <p>Check your credential and patient assignments at each practice.</p>
    </header>
    <div className="pro-bar">
      <span><LockSimple size={17} aria-hidden />Local demo · No chart access is granted.</span>
      <button className="pro-link" disabled={query.isFetching} onClick={() => query.refetch()}>
        <ArrowsClockwise size={17} aria-hidden />Refresh
      </button>
    </div>
    {query.isError ? <p role="alert">Could not verify practice status. Refresh to try again.</p>
      : !data ? <p role="status">Checking practice status…</p> : <>
        <div className="glass-card pro-credential">
          <Certificate size={32} weight="duotone" aria-hidden />
          <div>
            <h2>Professional credential</h2>
            {guidance && <p>{guidance}</p>}
            {data.expiresAt && ['verified', 'expired'].includes(data.credential) && <p>
              {data.credential === 'verified' ? 'Valid until ' : 'Expired on '}
              <time dateTime={data.expiresAt}>{new Date(data.expiresAt).toLocaleString('en-GB', {
                dateStyle: 'medium', timeStyle: 'short',
              })}</time>
            </p>}
          </div>
          <Status ok={data.credential === 'verified'} label={label} />
        </div>
        <div className="pro-practices">
          <h2>My practices</h2>
          {!data.practices.length ? <p>Accept an invitation from your practice to see its status here.</p> : <>
            <div role="group" aria-label="Select a practice" className="pro-options">
              {data.practices.map(p => <button key={p.id} aria-pressed={practice?.id === p.id}
                onClick={() => setSelected(p.id)}>{p.name}</button>)}
            </div>
            {practice ? <Practice key={practice.id} practice={practice} credential={data.credential} />
              : <p role="status">The selected practice is unavailable. Choose another practice.</p>}
          </>}
        </div>
        <p className="pro-checked">Last checked at <time dateTime={data.checkedAt}>
          {new Date(data.checkedAt).toLocaleTimeString('en-GB', { timeZoneName: 'short' })}
        </time></p>
      </>}
  </section>;
}

function Status({ ok, label }: { ok: boolean; label: string }) {
  const Icon = ok ? CheckCircle : MinusCircle;
  return <span className={ok ? 'pro-status ok' : 'pro-status'}><Icon size={17} weight="fill" aria-hidden />{label}</span>;
}

function Practice({ practice, credential }: { practice: PracticeSummary; credential: CredentialStatus }) {
  const { institutionActive, membership, assigned, eligible } = practice;
  const advice = !institutionActive ? 'Ask the practice administrator about the institution’s status.'
    : membership !== 'active' ? 'Ask the practice administrator to review your clinical membership.'
    : credential !== 'verified' ? 'Resolve your credential status before checking an assignment.'
    : !assigned ? 'Ask the practice administrator to confirm your patient assignment.'
    : 'Check a specific assignment using the record ID supplied by this practice.';
  return <article className="glass-card pro-detail">
    <h3>{practice.name}</h3>
    <dl>
      <div><dt>Institution</dt><dd><Status ok={institutionActive} label={institutionActive ? 'Active' : 'Inactive'} /></dd></div>
      <div><dt>Clinical membership</dt><dd><Status ok={membership === 'active'} label={
        membership === 'active' ? 'Active' : membership === 'suspended' ? 'Suspended' : 'Not active'
      } /></dd></div>
      <div><dt>Patient assignment</dt><dd><Status ok={assigned} label={assigned ? 'Assigned' : 'None active'} /></dd></div>
    </dl>
    <p>{advice}</p>
    {eligible && <AssignmentCheck workspaceId={practice.id} />}
  </article>;
}

function AssignmentCheck({ workspaceId }: { workspaceId: string }) {
  const request = useRef<AbortController | null>(null);
  const [state, setState] = useState<'idle' | 'pending' | 'passed' | 'denied' | 'error'>('idle');
  useEffect(() => () => request.current?.abort(), []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const patientId = String(new FormData(event.currentTarget).get('patientId')).trim();
    if (!patientId || state === 'pending') return;
    const controller = new AbortController();
    request.current = controller;
    setState('pending');
    try {
      const result = await workspaceRequest<{ eligible: boolean }>('/me/professional/check', 'POST',
        { workspaceId, patientId }, controller.signal);
      if (!controller.signal.aborted) setState(result.eligible ? 'passed' : 'denied');
    } catch {
      if (!controller.signal.aborted) setState('error');
    }
  }
  return <form onSubmit={submit}>
    <div className="pro-form">
      <label>Demo record ID<input name="patientId" className="input-field" required maxLength={160} pattern=".*\S.*"
        autoComplete="off" onChange={() => { request.current?.abort(); setState('idle'); }} /></label>
      <button className="btn-primary" disabled={state === 'pending'}>{state === 'pending' ? 'Checking…' : 'Check assignment'}</button>
    </div>
    <div role="status">
      {state === 'passed' && <p className="ok">Assignment confirmed for this record. Clinical actions remain disabled.</p>}
      {state === 'denied' && <p>Assignment unavailable. Check the practice and record ID, then refresh your status.</p>}
      {state === 'error' && <p>Could not check this assignment. Try again.</p>}
    </div>
  </form>;
}
