import { useQuery } from '@tanstack/react-query';
import { useWorkspace } from './WorkspaceGate';
import { workspaceRequest } from '../api/workspaces';
export function WorkspaceActivity() {
 const ws=useWorkspace();
 const query=useQuery({queryKey:['workspace-activity',ws?.id],queryFn:()=>workspaceRequest<{id:number;action:string;actor:string;createdAt:string}[]>(`/workspaces/${encodeURIComponent(ws!.id)}/activity`),enabled:!!ws});
 return <section className="p-4 lg:p-8 max-w-3xl space-y-4"><h1 className="text-3xl font-bold">Workspace activity</h1><p>{ws?.name} · Recorded server events. This is not a complete clinical access audit.</p>{query.isPending?<p role="status">Loading activity…</p>:query.isError?<div role="alert">{query.error.message}<button className="btn-secondary" onClick={()=>query.refetch()}>Retry</button></div>:query.data.length?<ol className="space-y-3">{[...query.data].sort((a,b)=>new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime()).map(event=><li className="glass-card p-4" key={event.id}><strong>{event.action.replaceAll('.',' · ')}</strong><p>Actor: {event.actor}</p><time>{new Date(event.createdAt).toLocaleString()}</time></li>)}</ol>:<p>No recorded activity yet.</p>}</section>;
}
