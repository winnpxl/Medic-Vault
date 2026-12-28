import { RequestError } from './recordErrors';
import { auth } from '../lib/firebase';
export interface Workspace { id: string; name: string; kind: 'personal' | 'organization'; role: string; recordAccess?: string; identityDemo?: boolean; status: string; details: Record<string, string>; }
export async function workspaceRequest<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  if (!auth.currentUser) throw new RequestError(401, 'Your session ended. Sign in again.');
  const token = await auth.currentUser.getIdToken();
  const opening = path === '/workspaces' && method === 'GET';
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: opening ? AbortSignal.timeout(12000) : signal,
      cache: 'no-store',
    });
  } catch (error) {
    if (!opening) throw error;
    throw new Error('You’re signed in. Check your connection and retry to open your workspace.');
  }
  if (response.status === 429) {
    throw new RequestError(429, 'Too many requests. Wait a few minutes before trying again.');
  }
  if (opening && response.status === 401) throw new Error('Your session could not be verified. Sign out and sign in again.');
  if (opening && (response.status === 404 || response.status >= 500 || !response.headers.get('content-type')?.includes('application/json'))) {
    throw new Error('You’re signed in, but the workspace service is unavailable. Try again in a few minutes.');
  }
  const data = await response.json().catch(() => {
    throw new RequestError(response.status, 'Unable to load the workspace response. Please retry.');
  });
  if (!response.ok) throw new RequestError(response.status, data.details?.map((d: {path: string; message: string}) => `${d.path}: ${d.message}`).join('; ') || data.error || 'Unable to save. Try again.');
  return data;
}
