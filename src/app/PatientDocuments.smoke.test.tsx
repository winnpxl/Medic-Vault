/* @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import { PatientDocuments } from './PatientDocuments';
import { downloadDocument, uploadDocument } from '../api/documents';
import { workspaceRequest } from '../api/workspaces';

vi.mock('../api/documents', () => ({ uploadDocument: vi.fn(), downloadDocument: vi.fn() }));
vi.mock('../api/workspaces', () => ({ workspaceRequest: vi.fn() }));

const patient = { id: 'patient', name: 'Sample', archivedAt: null };
const path = '/workspaces/personal%3Auser/patients/patient/documents';
const saved = {
  id: 'document', category: 'Prescription', name: 'sample.pdf', bytes: 100, uploadedBy: 'user', createdAt: '2026-12-12',
};
function show(canEdit: boolean, archivedAt: string | null = null) {
  return render(<QueryClientProvider client={new QueryClient()}>
    <PatientDocuments uid="user" workspaceId="personal:user" patient={{ ...patient, archivedAt }} canEdit={canEdit} />
  </QueryClientProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(workspaceRequest).mockResolvedValue({ storageMode: 'private', documents: [saved] });
});

it('validates, retries with the same file and refreshes the saved list', async () => {
  vi.mocked(workspaceRequest).mockResolvedValueOnce({ storageMode: 'private', documents: [] });
  vi.mocked(uploadDocument).mockRejectedValueOnce(new Error('Try again')).mockResolvedValueOnce({ id: saved.id });
  show(true);
  const input = await screen.findByLabelText('Choose document');
  const button = screen.getByRole('button', { name: 'Upload document' });
  fireEvent.change(input, { target: { files: [new File(['test'], 'sample.txt')] } });
  expect(screen.getByRole('alert')).toHaveTextContent('PDF');
  expect(button).toBeDisabled();
  const file = new File(['sample'], 'sample.pdf', { type: 'application/pdf' });
  fireEvent.change(input, { target: { files: [file] } });
  fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Prescription' } });
  expect(button).toBeEnabled();
  fireEvent.submit(input.closest('form')!);
  expect(await screen.findByRole('alert')).toHaveTextContent('Try again');
  expect(button).toBeEnabled();
  fireEvent.submit(input.closest('form')!);
  expect(await screen.findByText('Document uploaded.')).toBeInTheDocument();
  expect(uploadDocument).toHaveBeenCalledTimes(2);
  expect(uploadDocument).toHaveBeenLastCalledWith(path, 'user', file, 'Prescription', expect.anything(), expect.any(Function));
  expect(await screen.findByText('sample.pdf')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Documents' }));
  expect(screen.getAllByText('sample.pdf')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Download sample.pdf' }));
  await waitFor(() => expect(downloadDocument).toHaveBeenCalledOnce());
  expect(button).toBeDisabled();
});

it.each([[false, null], [true, '2026-12-12']] as const)('allows download only with edit=%s and archivedAt=%s', async (edit, archive) => {
  show(edit, archive);
  fireEvent.click(await screen.findByRole('button', { name: /Download sample.pdf/ }));
  await waitFor(() => expect(downloadDocument).toHaveBeenCalledWith(path, 'user', saved, expect.anything()));
  expect(screen.queryByLabelText('Choose document')).toBeNull();
});

it('orders tied uploads consistently and searches the same files in both views', async () => {
  const docs = [
    { ...saved, id: 'z', name: 'z.pdf', uploadedBy: 'other-id' },
    { ...saved, id: 'b', name: 'b.pdf' },
    { ...saved, id: 'a', name: 'a.pdf', createdAt: '2026-10-18T16:15:00Z' },
  ];
  vi.mocked(workspaceRequest).mockResolvedValue({ storageMode: 'private', documents: docs });
  show(false);
  const names = () => screen.getAllByRole('button', { name: /^Download / }).map(el => el.getAttribute('aria-label'));
  await screen.findByText('z.pdf');
  expect(names()).toEqual(['Download b.pdf', 'Download z.pdf', 'Download a.pdf']);
  expect(screen.getByRole('heading', { name: 'December 2026' })).toBeVisible();
  expect(screen.getAllByText('Added by you')).toHaveLength(2);
  expect(screen.getByText('Added by another user')).toBeVisible();
  expect(document.body).not.toHaveTextContent('other-id');
  expect(document.querySelector('time')).toHaveAttribute('datetime', saved.createdAt);
  fireEvent.click(screen.getByRole('button', { name: 'Documents' }));
  expect(names()).toEqual(['Download a.pdf', 'Download b.pdf', 'Download z.pdf']);
  const search = screen.getByRole('searchbox', { name: 'Search documents' });
  fireEvent.change(search, { target: { value: 'another user' } });
  expect(names()).toEqual(['Download z.pdf']);
  fireEvent.click(screen.getByRole('button', { name: 'Timeline' }));
  fireEvent.click(screen.getByRole('button', { name: 'Download z.pdf' }));
  expect(downloadDocument).toHaveBeenCalledWith(path, 'user', docs[0], expect.anything());
  fireEvent.change(search, { target: { value: 'absent' } });
  expect(screen.getByText('No matching documents.')).toBeVisible();
  expect(screen.queryByText('No documents yet.')).toBeNull();
  fireEvent.click(screen.getByText('Clear search'));
  expect(names()).toHaveLength(3);
  expect(workspaceRequest).toHaveBeenCalledOnce();
});

it('distinguishes a failed listing from an empty record and retries it', async () => {
  vi.mocked(workspaceRequest).mockRejectedValueOnce(new Error('Connection lost'))
    .mockResolvedValueOnce({ storageMode: 'disabled', documents: [saved] });
  show(true);
  expect(screen.getByRole('status')).toHaveTextContent('Loading documents');
  expect(await screen.findByRole('alert')).toHaveTextContent('Connection lost');
  expect(screen.queryByText('No documents yet.')).toBeNull();
  fireEvent.click(screen.getByText('Retry'));
  expect(await screen.findByText(saved.name)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Download sample.pdf' })).toBeDisabled();
  expect(screen.queryByLabelText('Choose document')).toBeNull();
});

it('drops a pending request and local upload state when the subject changes', async () => {
  const cache = new QueryClient();
  const chart = (id: string) => <QueryClientProvider client={cache}>
    <PatientDocuments uid="user" workspaceId="clinic" patient={{ ...patient, id }} canEdit />
  </QueryClientProvider>;
  const { rerender } = render(chart('A'));
  fireEvent.click(await screen.findByText('Add document'));
  const file = new File(['test'], 'first.pdf');
  fireEvent.change(screen.getByLabelText('Choose document'), { target: { files: [file] } });
  vi.mocked(uploadDocument).mockImplementationOnce(() => new Promise(() => {}));
  fireEvent.submit(screen.getByLabelText('Choose document').closest('form')!);
  const signal = vi.mocked(uploadDocument).mock.calls[0][4];
  vi.mocked(workspaceRequest).mockResolvedValueOnce({ storageMode: 'private', documents: [] });
  rerender(chart('B'));
  expect(signal.aborted).toBe(true);
  expect(screen.queryByText('sample.pdf')).toBeNull();
  expect(await screen.findByText('No documents yet.')).toBeVisible();
  expect(screen.getByText('Upload document')).toBeDisabled();
});
