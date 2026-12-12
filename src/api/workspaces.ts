import { auth } from '../lib/firebase';
export interface Workspace { id: string; name: string; kind: 'personal' | 'organization'; role: string; recordAccess?: string; status: string; details: Record<string, string>; }
export async function workspaceRequest<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  if (!auth.currentUser) throw new Error('Your session ended. Sign in again.');
  const token = await auth.currentUser.getIdToken();
  const response = await fetch(`/api${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.details?.map((d: {path: string; message: string}) => `${d.path}: ${d.message}`).join('; ') || data.error || 'Unable to save. Try again.');
  return data;
}
