/* @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { workspaceRequest } from '../api/workspaces';
import { downloadDocument } from '../api/documents';
import { RequestError } from '../api/recordErrors';
import { WorkspaceContext } from './WorkspaceContext';
import { WorkspaceRecords } from './WorkspaceRecords';

vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'demo' } }) }));
vi.mock('../api/workspaces', () => ({ workspaceRequest: vi.fn() }));
vi.mock('../api/documents', () => ({ downloadDocument: vi.fn(), uploadDocument: vi.fn() }));

const clinic = { id: 'clinic', kind: 'organization', name: 'Sample clinic', role: 'staff', recordAccess: 'edit', status: 'active', details: {} } as const;
const chart = { id: 'a', workspaceId: 'clinic', name: 'Sample A', age: 30, lastUpdated: '2026-12-20T14:00:00Z', status: 'Active' };
const listing = { storageMode: 'private', documents: [{ id: 'f', name: 'report.pdf', category: 'Lab result', uploadedBy: 'demo', bytes: 24, createdAt: chart.lastUpdated }] };

function Fixture() {
  const navigate = useNavigate();
  return <WorkspaceContext.Provider value={clinic}>
    <Link to="/app/patients/b">Open next chart</Link>
    <button onClick={() => navigate(-1)}>Back</button>
    <Routes><Route path="/app/patients/:patientId" element={<WorkspaceRecords />} /></Routes>
  </WorkspaceContext.Provider>;
}
function openChart() {
  render(<QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={['/app/patients/a']}><Fixture /></MemoryRouter>
  </QueryClientProvider>);
}

beforeEach(() => vi.resetAllMocks());

it('clears the previous chart and checks the grant again on Back', async () => {
  vi.mocked(workspaceRequest).mockResolvedValueOnce(chart).mockResolvedValueOnce(listing)
    .mockResolvedValueOnce({ ...chart, id: 'b', name: 'Sample B' })
    .mockImplementationOnce(() => new Promise(() => {}))
    .mockRejectedValueOnce(new RequestError(403, 'Grant revoked'));
  openChart();
  expect(await screen.findByText('report.pdf')).toBeVisible();
  fireEvent.click(screen.getByText('Open next chart'));
  expect(await screen.findByText('Loading documents…')).toBeVisible();
  expect(screen.queryByText('report.pdf')).toBeNull();
  expect(screen.queryByText('Sample A')).toBeNull();
  const request = vi.mocked(workspaceRequest).mock.calls[3];
  fireEvent.click(screen.getByText('Back'));
  expect(await screen.findByText('Record access unavailable')).toBeVisible();
  expect(request[3]?.aborted).toBe(true);
  expect(screen.queryByText(/Sample [AB]|report.pdf/)).toBeNull();
  expect(vi.mocked(workspaceRequest).mock.calls[4][0]).toBe('/workspaces/clinic/patients/a');
});

it('hides the chart when download access is withdrawn and lets the user recheck', async () => {
  vi.mocked(workspaceRequest).mockResolvedValueOnce(chart).mockResolvedValueOnce(listing)
    .mockResolvedValueOnce({ ...chart, canEdit: false }).mockResolvedValueOnce(listing);
  vi.mocked(downloadDocument).mockRejectedValueOnce(new RequestError(403, 'Access revoked'));
  openChart();
  fireEvent.click(await screen.findByRole('button', { name: 'Download report.pdf' }));
  expect(await screen.findByText('Record access unavailable')).toBeVisible();
  expect(screen.queryByText(/Sample A|report.pdf/)).toBeNull();
  fireEvent.click(screen.getByText('Retry'));
  expect(await screen.findByText('report.pdf')).toBeVisible();
  expect(workspaceRequest).toHaveBeenCalledTimes(4);
  expect(screen.queryByText('Add document')).toBeNull();
  expect(screen.queryByText('Edit patient')).toBeNull();
});

it('rejects a detail response for another workspace before listing files', async () => {
  vi.mocked(workspaceRequest).mockResolvedValueOnce({ ...chart, workspaceId: 'other' });
  openChart();
  expect(await screen.findByText('Record access unavailable')).toBeVisible();
  expect(screen.queryByText(/Sample A/)).toBeNull();
  expect(workspaceRequest).toHaveBeenCalledOnce();
});
