import { useState } from 'react';
import { ClockCounterClockwise, DownloadSimple, FileText, Files, Flask, ImageSquare, MagnifyingGlass, Note, Pill } from '@phosphor-icons/react';
import type { PatientDocument } from '../../shared/documents';
import './documentHistory.css';

interface Props {
  documents: PatientDocument[];
  uid: string;
  disabled: boolean;
  downloading: string;
  onDownload: (file: PatientDocument) => void;
}

const icons = { 'Lab result': Flask, Prescription: Pill, Imaging: ImageSquare, 'Clinical note': Note, Other: FileText };
const month = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
const timestamp = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
});

function byUpload(a: PatientDocument, b: PatientDocument) {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id);
}

function source(file: PatientDocument, uid: string) {
  if (!file.uploadedBy) return 'Uploader unknown';
  return file.uploadedBy === uid ? 'Added by you' : 'Added by another user';
}

function size(bytes: number) {
  return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MiB' : Math.ceil(bytes / 1024) + ' KiB';
}

export function DocumentHistory({ documents, uid, disabled, downloading, onDownload }: Props) {
  const [timeline, setTimeline] = useState(true);
  const [search, setSearch] = useState('');
  const term = search.trim().toLowerCase();
  const files = documents.filter(file =>
    [file.name, file.category, source(file, uid), timestamp.format(new Date(file.createdAt))]
      .some(value => value.toLowerCase().includes(term))
  ).sort(timeline ? byUpload : (a, b) => a.name.localeCompare(b.name) || byUpload(a, b));

  return <div className="record-history">
    <div className="history-toolbar">
      <div className="history-views" role="group" aria-label="Record view">
        <button type="button" aria-pressed={timeline} onClick={() => setTimeline(true)}>
          <ClockCounterClockwise size={18} aria-hidden="true" /> Timeline
        </button>
        <button type="button" aria-pressed={!timeline} onClick={() => setTimeline(false)}>
          <Files size={18} aria-hidden="true" /> Documents
        </button>
      </div>
      {documents.length > 0 && <label className="history-search">
        <MagnifyingGlass size={18} aria-hidden="true" />
        <input type="search" aria-label="Search documents" placeholder="Search documents" value={search}
          onChange={e => setSearch(e.target.value)} />
      </label>}
    </div>
    {!documents.length ? <p className="history-empty">No documents yet.</p> :
      !files.length ? <div className="history-empty">
        <p role="status">No matching documents.</p>
        <button type="button" className="btn-secondary" onClick={() => setSearch('')}>Clear search</button>
      </div> : <>
        <p className="history-order" aria-live="polite">
          {files.length} {files.length === 1 ? 'document' : 'documents'} · {timeline ? 'Newest uploads first' : 'Sorted by filename'}
        </p>
        <ol aria-label={timeline ? 'Upload timeline' : 'Documents by name'} className={timeline ? 'history-timeline' : 'history-files'}>
          {files.map((file, index) => {
            const Icon = icons[file.category];
            const date = new Date(file.createdAt);
            const period = month.format(date);
            const firstInMonth = index === 0 || month.format(new Date(files[index - 1].createdAt)) !== period;
            return <li key={file.id} data-month-start={firstInMonth || undefined}>
              {timeline && firstInMonth && <h3>{period}</h3>}
              <div className="history-row">
                <span className="history-icon" data-category={file.category}><Icon size={22} weight="duotone" aria-hidden="true" /></span>
                <div className="history-detail">
                  <span className="history-category">{file.category} · {size(file.bytes)}</span>
                  <strong>{file.name}</strong>
                  <p><span>Uploaded <time dateTime={file.createdAt}>{timestamp.format(date)}</time></span>
                    <span>{source(file, uid)}</span></p>
                </div>
                <button type="button" aria-label={`Download ${file.name}`} className="btn-secondary" disabled={disabled} onClick={() => onDownload(file)}>
                  <DownloadSimple size={18} aria-hidden="true" />
                  <span>{downloading === file.id ? 'Downloading…' : 'Download'}</span>
                </button>
              </div>
            </li>;
          })}
        </ol>
      </>}
  </div>;
}
