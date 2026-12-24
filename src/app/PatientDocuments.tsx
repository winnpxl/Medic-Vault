import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DownloadSimple, FileText, UploadSimple } from '@phosphor-icons/react';
import { documentCategories, documentType, maxDocumentBytes, type PatientDocument } from '../../shared/documents';
import { downloadDocument, uploadDocument } from '../api/documents';
import { workspaceRequest } from '../api/workspaces';
import { DropdownField } from '../components/common/DropdownField';

interface Props {
  workspaceId: string;
  uid: string;
  patient: { id: string; name: string; archivedAt: string | null };
  canEdit: boolean;
}
type Listing = { documents: PatientDocument[]; storageMode: 'development' | 'disabled' | 'private' };
const size = (bytes: number) => bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MiB' : Math.ceil(bytes / 1024) + ' KiB';

export function PatientDocuments({ workspaceId, uid, patient, canEdit }: Props) {
  const cache = useQueryClient();
  const path = '/workspaces/' + encodeURIComponent(workspaceId) + '/patients/' + encodeURIComponent(patient.id) + '/documents';
  const listing = useQuery({
    queryKey: ['documents', uid, workspaceId, patient.id],
    queryFn: () => workspaceRequest<Listing>(path),
    gcTime: 0, retry: false,
  });
  const [selected, setSelected] = useState<File>();
  const [progress, setProgress] = useState<number | null>(null);
  const [downloading, setDownloading] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const operation = useRef<AbortController | null>(null);
  useEffect(() => () => operation.current?.abort(), []);
  const busy = progress !== null || !!downloading;

  function choose(file?: File) {
    setNotice('');
    setError('');
    setSelected(undefined);
    if (!file) return;
    if (!documentType(file.name)) setError('Choose a PDF, JPEG or PNG file.');
    else if (!file.size || file.size > maxDocumentBytes) setError('Choose a non-empty file up to 4 MiB.');
    else if (file.name.length > 160) setError('Shorten the filename to 160 characters or fewer.');
    else setSelected(file);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;
    const form = event.currentTarget;
    const category = String(new FormData(form).get('category'));
    const controller = new AbortController();
    operation.current = controller;
    setError(''); setNotice(''); setProgress(0);
    try {
      const result = await uploadDocument(path, uid, selected, category, controller.signal, setProgress);
      form.reset();
      setSelected(undefined);
      setNotice(result.duplicate ? 'This document is already on the record.' : 'Document uploaded.');
    } catch (e) {
      if (controller.signal.aborted) setNotice('Transfer stopped. Check the list before retrying.');
      else setError((e as Error).message);
    } finally {
      setProgress(null);
      void listing.refetch();
      void cache.invalidateQueries({ queryKey: ['workspace-patients', workspaceId] });
      void cache.invalidateQueries({ queryKey: ['workspace-activity', workspaceId] });
    }
  }

  async function download(file: PatientDocument) {
    const controller = new AbortController();
    operation.current = controller;
    setError(''); setNotice(''); setDownloading(file.id);
    try {
      await downloadDocument(path, uid, file, controller.signal);
      void cache.invalidateQueries({ queryKey: ['workspace-activity', workspaceId] });
    } catch (e) {
      if (!controller.signal.aborted) setError((e as Error).message);
    } finally { setDownloading(''); }
  }

  return <section className="glass-card space-y-4" aria-labelledby="documents-heading">
    <header>
      <h2 id="documents-heading">Medical documents</h2>
      <p>Files attached to {patient.name} · {patient.archivedAt ? 'Archived record' : canEdit ? 'PDF, JPEG or PNG, up to 4 MiB each' : 'View only'}</p>
    </header>
    {listing.isPending ? <p role="status">Loading documents…</p> : listing.isError ?
      <div role="alert"><p>{listing.error.message}</p><button className="btn-secondary" onClick={() => listing.refetch()}>Retry</button></div> : <>
      {listing.data.storageMode === 'disabled' ? <p>Document storage is unavailable. Contact your administrator.</p> :
        canEdit && !patient.archivedAt && <form onSubmit={submit} className="space-y-3">
          {listing.data.storageMode === 'development' && <p className="text-sm text-amber-800">Development storage · Use sample files only. Malware scanning is off.</p>}
          <div className="grid gap-4 sm:grid-cols-2 items-end">
            <label className="min-w-0">Choose document
              <input className="block w-full mt-2" type="file" accept=".pdf,.jpg,.jpeg,.png" required disabled={busy}
                onChange={e => choose(e.target.files?.[0])} />
            </label>
            <DropdownField name="category" label="Category" defaultValue="Other" disabled={busy}>
              {documentCategories.map(category => <option key={category}>{category}</option>)}
            </DropdownField>
          </div>
          {progress !== null && <div role="status">
            <progress className="w-full" aria-label="Upload progress" max={100} value={progress} />
            <p>{progress === 100 ? 'Checking and saving document…' : 'Uploading ' + progress + '%'}</p>
          </div>}
          <div className="flex items-center">
            <button type="submit" className="btn-primary" disabled={!selected || busy}>
              <UploadSimple size={18} />{progress !== null ? 'Uploading…' : 'Upload document'}
            </button>
            {selected && <button type="button" disabled={!!downloading || progress === 100} className="btn-secondary" onClick={e => {
              if (progress !== null) operation.current?.abort();
              else { e.currentTarget.form?.reset(); choose(); }
            }}>Cancel</button>}
          </div>
        </form>}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!listing.data.documents.length ? <p className="text-sm text-gray-500">No documents yet.</p> :
        <ul className="divide-y divide-gray-200">
          {listing.data.documents.map(file => <li key={file.id} className="flex flex-wrap gap-3 items-center py-3">
            <FileText size={22} aria-hidden="true" />
            <div className="flex-1 min-w-36">
              <p className="font-medium">{file.name}</p>
              <p className="text-sm text-gray-500">{file.category} · {size(file.bytes)} · {new Date(file.createdAt).toLocaleDateString()} · Uploaded by {file.uploadedBy === uid ? 'you' : file.uploadedBy}</p>
            </div>
            <button type="button" aria-label={`Download ${file.name}`} className="btn-secondary" disabled={busy || listing.data.storageMode === 'disabled'} onClick={() => download(file)}>
              <DownloadSimple size={18} />{downloading === file.id ? 'Downloading…' : 'Download'}
            </button>
          </li>)}
        </ul>}
    </>}
  </section>;
}
