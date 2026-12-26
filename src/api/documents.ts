import { documentType, type PatientDocument } from '../../shared/documents';
import { RequestError } from './recordErrors';
import { auth } from '../lib/firebase';

async function authorization(uid: string) {
  const user = auth.currentUser;
  if (!user || user.uid !== uid) throw new RequestError(401, 'Your session ended. Sign in again.');
  return 'Bearer ' + await user.getIdToken();
}

export async function uploadDocument(path: string, uid: string, file: File, category: string, signal: AbortSignal, progress: (percent: number) => void) {
  const token = await authorization(uid);
  return new Promise<{ id: string; duplicate?: boolean }>((resolve, reject) => {
    signal.throwIfAborted();
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api' + path);
    xhr.setRequestHeader('Authorization', token);
    xhr.setRequestHeader('Content-Type', documentType(file.name)!);
    xhr.setRequestHeader('X-Document-Name', encodeURIComponent(file.name));
    xhr.setRequestHeader('X-Document-Category', category);
    xhr.responseType = 'json';
    xhr.timeout = 120000;
    xhr.upload.onprogress = e => {
      if (e.lengthComputable) progress(Math.round(100 * e.loaded / e.total));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response?.id) resolve(xhr.response);
      else reject(new RequestError(xhr.status, xhr.response?.error || 'Upload failed. Please retry.'));
    };
    xhr.onerror = xhr.ontimeout = () => reject(new Error('Connection lost. Retry to check or finish this upload.'));
    xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));
    signal.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

export async function downloadDocument(path: string, uid: string, document: PatientDocument, signal: AbortSignal) {
  const response = await fetch('/api' + path + '/' + encodeURIComponent(document.id), {
    signal, headers: { Authorization: await authorization(uid) }, cache: 'no-store',
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new RequestError(response.status, data?.error || 'Download failed. Please retry.');
  }
  const blob = await response.blob();
  signal.throwIfAborted();
  if (blob.size !== document.bytes) throw new Error('Incomplete download. Please retry.');
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement('a');
  link.href = url;
  link.download = document.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
