import { ChartInvitation } from './Connections';
import { PatientDocuments } from './PatientDocuments';
import { useAuth } from '../contexts/AuthContext';
import { DropdownField } from '../components/common/DropdownField';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { FolderSimple, ArrowUpRight, Heartbeat as FileHeart, Pulse as Activity, Plus, ShieldCheck } from '@phosphor-icons/react';
import { useQuery } from '@tanstack/react-query';
import { useWorkspace } from './WorkspaceContext';
import { accessLost } from '../api/recordErrors';
import { paths } from './paths';
import { workspaceRequest } from '../api/workspaces';
interface RecordData { workspaceId: string; canEdit?: boolean; id: string; name: string; age: number; files: number; status: string; version: number; archivedAt: string | null; lastUpdated: string; }
export function WorkspaceRecords({ dashboard = false }: { dashboard?: boolean }) {
  const ws = useWorkspace();
  const { user } = useAuth();
  const { patientId } = useParams();
  // Discard the form, notices and transfers together when history changes subject.
  return <RecordScreen key={JSON.stringify([user?.uid, ws?.id, patientId])} dashboard={dashboard} />;
}

function RecordScreen({ dashboard }: { dashboard: boolean }) {
  const ws = useWorkspace();
  const { user } = useAuth();
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [accessAttempt, setAccessAttempt] = useState(0);
  const [denied, setDenied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useSearchParams();
  const search = patientId ? '' : params.get('q') || '';
  const setSearch = (value: string) => setParams(value ? {q:value} : {});
  const [page,setPage]=useState(0);
  const [sort,setSort]=useState('name');
  const [showArchived,setShowArchived]=useState(false);
  const organization = ws?.kind === 'organization';
  const base = '/workspaces/' + encodeURIComponent(ws?.id || '') + '/patients';
  const query = useQuery({
    queryKey: ['workspace-patients', ws?.id, user?.uid, patientId ?? (dashboard ? 'overview' : 'list'), accessAttempt],
    queryFn: async ({ signal }) => {
      if (!patientId) return workspaceRequest<RecordData[]>(base + '?archived=true', 'GET', undefined, signal);
      const patient = await workspaceRequest<RecordData>(base + '/' + encodeURIComponent(patientId), 'GET', undefined, signal);
      return patient.id === patientId && patient.workspaceId === ws?.id ? [patient] : [];
    },
    enabled: !!ws && !!user, retry: false, staleTime: 0, gcTime: 0, refetchOnWindowFocus: 'always',
  });
  const record = organization && !patientId ? undefined : query.data?.[0];
  const canEdit = record?.canEdit ?? (organization ? ws?.recordAccess === 'edit' : ws?.role === 'owner');
  const unavailable = denied || accessLost(query.error) || (patientId && query.isSuccess && !record);
  function retryAccess() {
    // Remount only with fresh permissions, even if the old query is still cached.
    setAccessAttempt(attempt => attempt + 1);
    setDenied(false);
  }
  function reportError(e: unknown) {
    if (accessLost(e)) { setEditing(false); setDenied(true); }
    else setError((e as Error).message);
  }
  const matchesSearch = (p: RecordData) => `${p.name} ${p.id}`.toLowerCase().includes(search.toLowerCase());
  const filtered = (query.data || []).filter(p => (showArchived || !p.archivedAt) && matchesSearch(p)).sort((a,b)=>sort==='name' ? a.name.localeCompare(b.name) : b.lastUpdated.localeCompare(a.lastUpdated));
  const currentPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / 25) - 1));
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || busy) return;
    const form = new FormData(event.currentTarget);
    setError('');
    setBusy(true);
    try {
      const saved = await workspaceRequest<RecordData>(
        record ? base + '/' + encodeURIComponent(record.id) : base, record ? 'PATCH' : 'POST',
        {
          name: form.get('name'), age: Number(form.get('age')),
          status: organization ? String(form.get('status')) : 'Personal record',
          department: organization ? String(form.get('department') || '') : '',
          ...(record ? { version: record.version } : {}),
        },
      );
      if (organization && !record) navigate(paths.patient(saved.id));
      else { await query.refetch(); setEditing(false); }
    } catch (e) { reportError(e); }
    finally { setBusy(false); }
  }

  async function archive() {
    if (!record || !canEdit || busy) return;
    if (!window.confirm(`${record.archivedAt ? 'Restore' : 'Archive'} ${record.name} in ${ws?.name}? Archived records can be restored here.`)) return;
    setBusy(true);
    setError('');
    try {
      await workspaceRequest(base + '/' + encodeURIComponent(record.id) + '/archive', 'POST', {
        archived: !record.archivedAt, version: record.version,
      });
      await query.refetch();
    } catch (e) { reportError(e); }
    finally { setBusy(false); }
  }

  if (unavailable) return <section className="workspace-page">
    <h1>Record access unavailable</h1>
    <p role="alert">Check the selected workspace and your record permissions. Contact the workspace owner if you need access.</p>
    <div className="flex flex-wrap gap-3">
      <button className="btn-primary" disabled={query.isFetching} onClick={retryAccess}>Retry</button>
      {ws?.identityDemo && organization && <Link className="btn-secondary" to="/app/professional">Check practice status</Link>}
      <Link className="btn-secondary" to={patientId ? paths.patients() : dashboard ? paths.settings() : paths.dashboard()}>
        {patientId ? organization ? 'Back to registry' : 'My record' : dashboard ? 'My profile' : 'Workspace overview'}
      </Link>
    </div>
  </section>;
  return <section className={`workspace-page page-records space-y-6 ${dashboard ? 'page-overview' : ''}`}><header className="records-heading">{patientId && <Link className="text-sm underline underline-offset-4" to={paths.patients()}>{organization ? 'Back to registry' : 'My record'}</Link>}<h1 className="text-3xl font-bold">{dashboard ? 'Your workspace' : patientId ? 'Patient record' : organization ? 'Patient registry' : 'My personal record'}</h1><p className="text-gray-400 mt-2">{patientId ? ws?.name : organization ? 'Patients belong to this organization. Record access follows explicit membership grants.' : dashboard ? 'A clear view of your record and account. Everything in one place.' : 'Your basic health record, kept separate from hospital and clinic workspaces.'}</p></header>
    {query.isPending || (query.isFetching && !query.isFetchedAfterMount) ? <p role="status">Loading your record…</p> : query.isError ? <div role="alert"><p>{query.error.message}</p><button className="btn-primary" onClick={() => query.refetch()}>Retry</button></div> : <>
      {dashboard && <><div className="dna-metrics">{[{label:'Active records',value:query.data.filter(p=>!p.archivedAt).length,icon:FileHeart,note:'Saved in this workspace'},{label:'Archived records',value:query.data.filter(p=>p.archivedAt).length,icon:ShieldCheck,note:'Available to restore'},{label:'Medical documents',value:query.data.reduce((sum,p)=>sum+p.files,0),icon:Activity,note:'Including archived records'}].map(({label,value,icon:Icon,note})=><div className="dna-metric" key={label}><span>{label}<Icon size={20} /></span><strong>{value}</strong><p>{note}</p></div>)}</div><section className="dna-access"><h2>Workspace access</h2><div className="dna-folder-grid">{[{to:'/app/patients',title:organization ? 'Patient registry' : 'My personal record',label:'Records',value:String(query.data.length),detail:organization ? 'Organization' : 'Personal'},{to:'/app/activity',title:'Workspace activity',label:'Events',value:'View activity',detail:'Recorded events'},{to:'/app/settings',title:'Account profile',label:'Settings',value:'Manage profile',detail:'Your account'}].map(item=><Link key={item.to} to={item.to} className="dna-folder"><div className="dna-folder-title"><FolderSimple size={22} weight="fill" /><h3>{item.title}</h3><ArrowUpRight size={18} /></div><dl><div><dt>{item.label}</dt><span /><dd>{item.value}</dd></div><div><dt>Workspace</dt><span /><dd>{item.detail}</dd></div></dl></Link>)}</div></section></>}
      {editing && canEdit ? <form onSubmit={save} className="glass-card p-6 space-y-4"><h2 className="text-xl font-bold">{record ? 'Edit' : 'Create'} {organization ? 'patient' : 'my record'}</h2><p>Saving in: {ws?.name}</p><label className="block">Full name<input className="input-field mt-1" name="name" required maxLength={160} defaultValue={record?.name} /></label><label className="block">Age<input className="input-field mt-1" name="age" type="number" min={0} max={150} required defaultValue={record?.age} /></label>{organization && <><label className="block">Status<DropdownField className="input-field" name="status" defaultValue={record?.status || 'Active'}><option>Active</option><option>Discharged</option></DropdownField></label><label className="block">Department (optional)<input className="input-field" name="department" maxLength={100} defaultValue={(record as RecordData & {department?:string})?.department || ''} /></label></>}<p className="text-sm text-gray-400">Save the record to manage medical documents.</p><div className="flex gap-3"><button disabled={busy} className="btn-primary">{busy ? 'Saving…' : organization ? 'Save patient' : 'Save my record'}</button><button type="button" className="btn-secondary" disabled={busy} onClick={() => { setEditing(false); setError(''); }}>Cancel</button></div></form> : record ? <>
        {!dashboard && !organization && !patientId && search && <label className="block">Find my record<input className="input-field mt-1" type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>}
        {matchesSearch(record) ? <article className="glass-card record-summary">
          <div>
            <h2>{record.name}</h2>
            <p>Age {record.age} · {record.archivedAt ? 'Archived' : organization ? record.status : 'Active personal record'}</p>
            <p className="text-sm">Record ID · {record.id}</p>
            <p className="text-sm">Saved <time dateTime={record.lastUpdated}>{new Date(record.lastUpdated).toLocaleString('en-GB', {
              day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
            })}</time></p>
          </div>
          <div className="flex flex-wrap gap-3">
            {dashboard ? <Link className="btn-secondary" to={paths.patients()}><FileHeart size={16} />Open records</Link> :
              canEdit && <>
                {!record.archivedAt && <button disabled={busy} className="btn-primary" onClick={() => setEditing(true)}>
                  {organization ? 'Edit patient' : 'Edit my record'}
                </button>}
                <button className="btn-secondary" disabled={busy} onClick={archive}>
                  {busy ? 'Saving…' : record.archivedAt ? 'Restore record' : 'Archive record'}
                </button>
              </>}
          </div>
        </article> : <p>No matching record. <button className="btn-secondary" onClick={() => setSearch('')}>Clear search</button></p>}
        {ws?.identityDemo && organization && patientId && user && canEdit && matchesSearch(record) &&
          <ChartInvitation key={record.version} uid={user.uid} path={base + '/' + encodeURIComponent(patientId) + '/connection'}
            version={record.version} archived={!!record.archivedAt} onAccessLost={() => setDenied(true)} />}
        {!dashboard && ws && user && matchesSearch(record) &&
          <PatientDocuments onAccessLost={() => setDenied(true)} workspaceId={ws.id} workspaceName={ws.name} uid={user.uid} patient={record} canEdit={canEdit} />}
      </> : <div className="glass-card record-empty"><div className="record-empty-icon"><FileHeart size={28} /></div><div><h2 className="text-xl font-bold">{organization ? 'Select a patient or create a record' : 'No personal record yet'}</h2><p>{organization ? 'Use the registry below. Records are saved to the active organization.' : 'Start with your name and age. You can update or archive your record whenever you need.'}</p></div><button disabled={!canEdit} className="btn-primary" onClick={() => setEditing(true)}><Plus size={16} />{organization ? 'Add patient' : 'Create my record'}</button></div>}
    </>}
    {organization && !dashboard && !patientId && !query.isError && !query.isPending && <section className="space-y-4"><div className="dna-toolbar"><input type="search" aria-label="Search name or record ID" placeholder="Filter patients by name or ID…" className="input-field" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}} /><DropdownField aria-label="Sort patients" className="input-field" value={sort} onChange={e=>{setSort(e.target.value);setPage(0);}}><option value="name">Name</option><option value="updated">Last updated</option></DropdownField><label className="flex items-center gap-2"><input type="checkbox" checked={showArchived} onChange={e=>{setShowArchived(e.target.checked);setPage(0);}} />Include archived</label><button className="btn-secondary ml-auto" disabled={!canEdit} onClick={()=>setEditing(true)}><Plus size={18} />Add patient</button></div><div className="dna-table-wrap"><table><thead><tr><th>Name</th><th>Record ID</th><th>Age</th><th>Status</th><th>Last updated</th><th>Actions</th></tr></thead><tbody>{filtered.slice(currentPage*25,currentPage*25+25).map(patient=><tr key={patient.id}><td>{patient.name}</td><td>{patient.id}</td><td>{patient.age}</td><td><span className="dna-badge">{patient.archivedAt ? 'Archived' : patient.status}</span></td><td>{new Date(patient.lastUpdated).toLocaleDateString()}</td><td><Link className="btn-secondary" to={paths.patient(patient.id)}>View record<span className="sr-only"> for {patient.name}</span></Link></td></tr>)}</tbody></table>{!filtered.length && <p className="p-6 text-gray-400">No matching patients. Try another filter or add a patient.</p>}</div><footer className="dna-pagination"><span>{filtered.length} matching records</span><div><button className="btn-secondary" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous</button><span>Page {currentPage+1} of {Math.max(1,Math.ceil(filtered.length/25))}</span><button className="btn-secondary" disabled={(currentPage+1)*25>=filtered.length} onClick={()=>setPage(currentPage+1)}>Next</button></div></footer></section>}
    {dashboard && <aside className="overview-footer"><ShieldCheck size={18} /><div><h2>Your workspace, your context</h2><p>{organization ? 'Organization records follow your membership permissions.' : 'Personal records belong to you. Joining an organization does not move them into its registry.'}</p></div></aside>}
    {error && <p role="alert" className="text-red-400">{error}</p>}
  </section>;
}
