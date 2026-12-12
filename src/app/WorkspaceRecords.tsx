import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useWorkspace } from './WorkspaceGate';
import { workspaceRequest } from '../api/workspaces';
interface RecordData { id: string; name: string; age: number; status: string; version: number; archivedAt: string | null; lastUpdated: string; }
export function WorkspaceRecords({ dashboard = false }: { dashboard?: boolean }) {
  const ws = useWorkspace();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [page,setPage]=useState(0);
  const [sort,setSort]=useState('name');
  const [showArchived,setShowArchived]=useState(false);
  const query = useQuery({ queryKey: ['workspace-patients', ws?.id], queryFn: () => workspaceRequest<RecordData[]>(`/workspaces/${encodeURIComponent(ws!.id)}/patients?archived=true`), enabled: !!ws });
  const [selectedId,setSelectedId] = useState<string | null>(null);
  const organization = ws?.kind === 'organization';
  const canEdit = !organization || ws?.recordAccess === 'edit';
  const record = organization ? query.data?.find(p=>p.id===selectedId) : query.data?.[0];
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); setError(''); setBusy(true);
    try { await workspaceRequest(`/workspaces/${encodeURIComponent(ws!.id)}/patients${record ? `/${record.id}` : ''}`, record ? 'PATCH' : 'POST', { name: form.get('name'), age: Number(form.get('age')), status: organization ? String(form.get('status')) : 'Personal record', department: organization ? String(form.get('department') || '') : '', ...(record ? { version: record.version } : {}) }); await query.refetch(); setEditing(false); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function archive() {
    if (!record || !window.confirm(`${record.archivedAt ? 'Restore' : 'Archive'} your personal record in ${ws?.name}? Archived records can be restored here.`)) return;
    setBusy(true); setError('');
    try { await workspaceRequest(`/workspaces/${encodeURIComponent(ws!.id)}/patients/${record.id}/archive`, 'POST', { archived: !record.archivedAt, version: record.version }); await query.refetch(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <section className="p-4 lg:p-8 max-w-4xl space-y-6"><div><p className="text-sm text-gray-400">{ws?.name} · {organization ? 'Organization' : 'Personal'} · {ws?.role}</p><h1 className="text-3xl font-bold mt-2">{dashboard ? 'Your workspace' : organization ? 'Patient registry' : 'My personal record'}</h1><p className="text-gray-400 mt-2">{organization ? 'Patients belong to this organization. Record access follows explicit membership grants.' : 'This record belongs to you personally. It is not part of a hospital or clinic. Records for other people are not enabled.'}</p></div>
    {query.isPending ? <p role="status">Loading your record…</p> : query.isError ? <div role="alert"><p>{query.error.message}</p><button className="btn-primary" onClick={() => query.refetch()}>Retry</button></div> : <>
      {dashboard && <div className="glass-card p-5"><p>Active {organization ? 'organization patients' : 'personal records'}</p><strong className="text-3xl">{query.data?.filter(p=>!p.archivedAt).length || 0}</strong><p className="text-sm text-gray-400">Based on saved records in this workspace.</p></div>}
      {editing ? <form onSubmit={save} className="glass-card p-6 space-y-4"><h2 className="text-xl font-bold">{record ? 'Edit' : 'Create'} {organization ? 'patient' : 'my record'}</h2><p>Saving in: {ws?.name}</p><label className="block">Full name<input className="input-field mt-1" name="name" required maxLength={160} defaultValue={record?.name} /></label><label className="block">Age<input className="input-field mt-1" name="age" type="number" min={0} max={150} required defaultValue={record?.age} /></label>{organization && <><label className="block">Status<select className="input-field" name="status" defaultValue={record?.status || 'Active'}><option>Active</option><option>Discharged</option></select></label><label className="block">Department (optional)<input className="input-field" name="department" maxLength={100} defaultValue={(record as RecordData & {department?:string})?.department || ''} /></label></>}<p className="text-sm text-gray-400">Only basic record is supported in this initial version. No diagnosis or medical documents are collected here.</p><div className="flex gap-3"><button disabled={busy} className="btn-primary">{busy ? 'Saving…' : organization ? 'Save patient' : 'Save my record'}</button><button type="button" className="btn-secondary" disabled={busy} onClick={() => { setEditing(false); setError(''); }}>Cancel</button></div></form> : record ? <>
        <label className="block">Find my record<input className="input-field mt-1" type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>
        {record.name.toLowerCase().includes(search.toLowerCase()) ? <article className="glass-card p-6 space-y-3"><h2 className="text-xl font-bold">{record.name}</h2><p>Age: {record.age} · {record.archivedAt ? 'Archived' : 'Active personal record'}</p><p className="text-sm text-gray-400">Saved {new Date(record.lastUpdated).toLocaleString()}</p><p className="text-sm break-all">Record ID: {record.id}</p><div className="flex gap-3">{canEdit && !record.archivedAt && <button disabled={busy} className="btn-primary" onClick={() => setEditing(true)}>{organization ? 'Edit patient' : 'Edit my record'}</button>}<button className="btn-secondary" disabled={busy || !canEdit} onClick={archive}>{busy ? 'Saving…' : record.archivedAt ? 'Restore record' : 'Archive record'}</button></div></article> : <p>No matching record. <button className="btn-secondary" onClick={() => setSearch('')}>Clear search</button></p>}
      </> : <div className="glass-card p-6 space-y-3"><h2 className="text-xl font-bold">{organization ? 'Select a patient or create a record' : 'No personal record yet'}</h2><p>{organization ? 'Use the registry below. Records are saved to the active organization.' : 'Create your own basic record to get started.'}</p><button disabled={!canEdit} className="btn-primary" onClick={() => setEditing(true)}>{organization ? 'Add patient' : 'Create my record'}</button></div>}
    </>}
    {organization && !query.isError && <div className="glass-card p-5 space-y-3"><h2 className="text-xl font-bold">Organization patients</h2><label className="block">Search name or record ID<input type="search" className="input-field" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}} /></label><label className="block">Sort<select className="input-field" value={sort} onChange={e=>setSort(e.target.value)}><option value="name">Name</option><option value="updated">Last updated</option></select></label><label className="block"><input type="checkbox" checked={showArchived} onChange={e=>{setShowArchived(e.target.checked);setPage(0);}} /> Include archived records</label><button className="btn-primary" disabled={!canEdit} onClick={()=>{setSelectedId(null);setEditing(true);}}>Add patient</button>{query.data?.filter(p=>(showArchived || !p.archivedAt) && `${p.name} ${p.id}`.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):b.lastUpdated.localeCompare(a.lastUpdated)).slice(page*25,page*25+25).map(p=><button key={p.id} className="block w-full text-left btn-secondary" onClick={()=>{setSelectedId(p.id);setEditing(false);}}>{p.name} · {p.archivedAt ? 'Archived' : p.status}</button>)}<div className="flex gap-3"><button className="btn-secondary" disabled={page===0} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page+1}</span><button className="btn-secondary" disabled={(query.data?.filter(p=>(showArchived || !p.archivedAt)&&`${p.name} ${p.id}`.toLowerCase().includes(search.toLowerCase())).length || 0)<=(page+1)*25} onClick={()=>setPage(page+1)}>Next</button></div></div>}
    {error && <p role="alert" className="text-red-400">{error}</p>}
  </section>;
}
