import { DropdownField } from '../components/common/DropdownField';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CaretDown } from '@phosphor-icons/react';
import { useWorkspace } from './WorkspaceContext';
import { workspaceRequest } from '../api/workspaces';
export function WorkspaceActivity() {
  const ws = useWorkspace();
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const query = useQuery({queryKey:['workspace-activity',ws?.id],queryFn:()=>workspaceRequest<{id:number;action:string;actor:string;createdAt:string}[]>(`/workspaces/${encodeURIComponent(ws!.id)}/activity`),enabled:!!ws});
  const events = [...(query.data || [])].filter(event => `${event.action} ${event.actor}`.toLowerCase().includes(search.toLowerCase()) && (!action || event.action === action)).sort((a,b)=>new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime());
  return <section className="workspace-page page-activity"><header><h1>Workspace activity</h1><p>Recorded events in {ws?.name}. This is not a complete clinical access audit.</p></header>
    <div className="dna-toolbar"><input aria-label="Search activity" type="search" className="input-field" placeholder="Search by actor or action…" value={search} onChange={e=>setSearch(e.target.value)} /><DropdownField aria-label="Filter activity by action" className="input-field" value={action} onChange={e=>setAction(e.target.value)}><option value="">All actions</option>{[...new Set(query.data?.map(event=>event.action))].map(value=><option key={value} value={value}>{value.replaceAll('.',' · ')}</option>)}</DropdownField></div>
    {query.isPending ? <p role="status">Loading activity…</p> : query.isError ? <div role="alert"><p>{query.error.message}</p><button className="btn-secondary" onClick={()=>query.refetch()}>Retry</button></div> : events.length ? <ol className="space-y-3">{events.map(event=><li key={event.id}><details className="dna-event"><summary><div><strong>{event.action.replaceAll('.',' · ')}</strong><small>Actor: {event.actor}</small></div><div className="flex items-center gap-4"><time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString()}</time><CaretDown size={16} aria-hidden="true" /></div></summary><dl><div><dt>Action</dt><dd>{event.action}</dd></div><div><dt>Actor</dt><dd>{event.actor}</dd></div><div><dt>Event ID</dt><dd>{event.id}</dd></div><div><dt>Recorded at</dt><dd>{new Date(event.createdAt).toLocaleString()}</dd></div></dl></details></li>)}</ol> : <div className="glass-card p-8"><h2>{query.data?.length ? 'No matching events' : 'No recorded activity yet'}</h2><p className="text-gray-400 mt-2">{query.data?.length ? 'Try a different search or action filter.' : 'Recorded workspace events will appear here as they happen.'}</p></div>}
  </section>;
}
