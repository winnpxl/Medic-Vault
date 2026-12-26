import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, UploadSimple } from '@phosphor-icons/react';
import { documentCategories, documentType, maxDocumentBytes, type PatientDocument } from '../../shared/documents';
import { downloadDocument, uploadDocument } from '../api/documents';
import { workspaceRequest } from '../api/workspaces';
import { accessLost } from '../api/recordErrors';
import { DropdownField } from '../components/common/DropdownField';
import { DocumentHistory } from './DocumentHistory';

interface Props {
  workspaceName?: string;
  onAccessLost?: () => void;
  workspaceId: string;
  uid: string;
  patient: { id: string; name: string; archivedAt: string | null };
  canEdit: boolean;
}
type Listing = { documents: PatientDocument[]; storageMode: 'development' | 'disabled' | 'private' };
export function PatientDocuments(props: Props) {
  return <RecordDocuments key={JSON.stringify([props.uid, props.workspaceId, props.patient.id, props.canEdit, props.patient.archivedAt])} {...props} />;
}

function RecordDocuments({ workspaceId, workspaceName, uid, patient, canEdit, onAccessLost }: Props) {
  const cache = useQueryClient();
  const path = '/workspaces/' + encodeURIComponent(workspaceId) + '/patients/' + encodeURIComponent(patient.id) + '/documents';
  const listing = useQuery({
    queryKey: ['documents', uid, workspaceId, patient.id],
    queryFn: ({ signal }) => workspaceRequest<Listing>(path, 'GET', undefined, signal),
    staleTime: 0, refetchOnWindowFocus: 'always',
    gcTime: 0, retry: false,
  });
  const [uploadVersion, setUploadVersion] = useState(0);
  const [showForm, setShowForm] = useState<boolean>();
  const [selected, setSelected] = useState<File>();
  const [progress, setProgress] = useState<number | null>(null);
  const [downloading, setDownloading] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const operation = useRef<AbortController | null>(null);
  useEffect(() => () => {
    operation.current?.abort();
    operation.current = null;
  }, []);
  const [denied, setDenied] = useState(false);
  const unavailable = denied || accessLost(listing.error);
  useEffect(() => {
    if (unavailable) {
      operation.current?.abort();
      onAccessLost?.();
    }
  }, [unavailable, onAccessLost]);
  const canUpload = canEdit && !patient.archivedAt && listing.data?.storageMode !== 'disabled';
  const formVisible = canUpload && (showForm ?? !listing.data?.documents.length);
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
    if (!selected || busy || !canUpload) return;
    const form = event.currentTarget;
    const category = String(new FormData(form).get('category'));
    const controller = new AbortController();
    operation.current = controller;
    setError(''); setNotice(''); setProgress(0);
    try {
      const result = await uploadDocument(path, uid, selected, category, controller.signal, setProgress);
      if (controller.signal.aborted) return;
      form.reset();
      setSelected(undefined);
      setShowForm(false);
      setUploadVersion(version => version + 1);
      setNotice(result.duplicate ? 'This document is already on the record.' : 'Document uploaded.');
    } catch (e) {
      if (controller.signal.aborted) setNotice('Transfer stopped. Check the list before retrying.');
      else if (accessLost(e)) setDenied(true);
      else setError((e as Error).message);
    } finally {
      if (operation.current === controller) {
        operation.current = null;
        setProgress(null);
        void listing.refetch();
        void cache.invalidateQueries({ queryKey: ['workspace-patients', workspaceId, uid] });
        void cache.invalidateQueries({ queryKey: ['workspace-activity', workspaceId] });
      }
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
      if (accessLost(e)) setDenied(true);
      else if (!controller.signal.aborted) setError((e as Error).message);
    } finally { operation.current = null; setDownloading(''); }
  }

  if (unavailable) return <p role="alert">Document access is unavailable. Check your workspace permissions.</p>;
  return <section className="record-documents glass-card space-y-4" aria-labelledby="documents-heading">
    <header className="document-heading">
      <div>
        <h2 id="documents-heading">Medical documents</h2>
        <p>{patient.name}{workspaceName && ' · ' + workspaceName}{patient.archivedAt ? ' · Archived record' : !canEdit && ' · View only'}</p>
      </div>
      {listing.isSuccess && canUpload && <button type="button" disabled={busy} className="btn-secondary"
        aria-expanded={formVisible} aria-controls="document-upload" onClick={() => setShowForm(!formVisible)}>
        {formVisible ? 'Hide upload' : <><Plus size={16} aria-hidden="true" /> Add document</>}
      </button>}
    </header>
    {listing.isPending ? <p role="status">Loading documents…</p> : listing.isError ?
      <div role="alert"><p>Could not load documents. {listing.error.message}</p><button className="btn-secondary" onClick={() => listing.refetch()}>Retry</button></div> : <>
      {listing.data.storageMode === 'disabled' ? <p>Document storage is unavailable. Contact your administrator.</p> :
        canUpload && <form hidden={!formVisible} id="document-upload" onSubmit={submit} className="space-y-3">
          <p className="text-sm">PDF, JPEG or PNG, up to 4 MiB each</p>
          {listing.data.storageMode === 'development' && <p className="text-sm text-amber-800">Development storage · Use sample files only. Malware scanning is off.</p>}
          <div className="grid gap-4 sm:grid-cols-2 items-end">
            <label className="min-w-0">Choose document
              <input className="block w-full mt-2" type="file" accept=".pdf,.jpg,.jpeg,.png" required disabled={busy}
                onChange={e => { setShowForm(true); choose(e.target.files?.[0]); }} />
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
      {downloading && <p className="sr-only" role="status">Downloading document…</p>}
      <DocumentHistory key={uploadVersion} documents={listing.data.documents} uid={uid} disabled={busy || listing.data.storageMode === 'disabled'}
        downloading={downloading} onDownload={download} />
    </>}
  </section>;
}
