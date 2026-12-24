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
  expect(button).toBeDisabled();
});

it.each([[false, null], [true, '2026-12-12']] as const)('allows download only with edit=%s and archivedAt=%s', async (edit, archive) => {
  show(edit, archive);
  fireEvent.click(await screen.findByRole('button', { name: /Download sample.pdf/ }));
  await waitFor(() => expect(downloadDocument).toHaveBeenCalledWith(path, 'user', saved, expect.anything()));
  expect(screen.queryByLabelText('Choose document')).toBeNull();
});
