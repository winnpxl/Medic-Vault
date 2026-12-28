/* @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { workspaceRequest } from '../api/workspaces';
import { RequestError } from '../api/recordErrors';
import { ChartInvitation, ProvidersPage } from './Connections';
import { WorkspaceContext } from './WorkspaceContext';

vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'demo', email: 'demo@example.test' } }) }));
vi.mock('../api/workspaces', () => ({ workspaceRequest: vi.fn() }));

const personal = { id: 'self', name: 'Personal', kind: 'personal', role: 'owner', status: 'active', details: {}, identityDemo: true } as const;
const invitation = { id: 'first', clinic: 'Sample clinic', location: 'Lagos', status: 'invited', expiresAt: '2027-01-02T08:00:00Z' };
const api = vi.mocked(workspaceRequest);
beforeEach(() => vi.resetAllMocks());

function openInbox() {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>
    <WorkspaceContext.Provider value={personal}><ProvidersPage /></WorkspaceContext.Provider>
  </MemoryRouter></QueryClientProvider>);
}

it('previews the clinic before a reply and leaves an uncertain match for manual review', async () => {
  api.mockResolvedValueOnce([invitation]).mockResolvedValueOnce({ ok: true })
    .mockResolvedValueOnce([{ ...invitation, status: 'review' }]);
  openInbox();
  fireEvent.click(await screen.findByText('Review invitation'));
  expect(api).toHaveBeenCalledOnce();
  expect(screen.getByText('Lagos')).toBeVisible();
  expect(screen.getByText('Confirm invitation')).toBeVisible();
  fireEvent.click(screen.getByText('Ask clinic to check'));
  expect(await screen.findByText('Help requested')).toBeVisible();
  expect(api).toHaveBeenCalledWith('/me/connections/first', 'POST', { action: 'review' });
  expect(screen.queryByText('Confirm invitation')).toBeNull();
});

it('clears stale clinic details on denial and recovers through refresh', async () => {
  api.mockResolvedValueOnce([invitation]).mockRejectedValueOnce(new RequestError(403, 'Unavailable')).mockResolvedValueOnce([]);
  openInbox();
  expect(await screen.findByText('Sample clinic')).toBeVisible();
  fireEvent.click(screen.getByText('Refresh'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load connections');
  expect(screen.queryByText('Sample clinic')).toBeNull();
  expect(screen.queryByText('No clinic invitations')).toBeNull();
  fireEvent.click(screen.getByText('Refresh'));
  expect(await screen.findByText('No clinic invitations')).toBeVisible();
});

it('requires a fresh identity check after an invitation is replaced', async () => {
  const confirmed = { id: 'first', status: 'confirmed', email: 'sample@example.test' };
  api.mockResolvedValueOnce(confirmed).mockResolvedValueOnce({ ...confirmed, id: 'second', email: 'new@example.test' });
  render(<QueryClientProvider client={new QueryClient()}>
    <ChartInvitation path="/chart/connection" uid="staff" archived={false} version={1} onAccessLost={vi.fn()} />
  </QueryClientProvider>);
  expect(await screen.findByText('Connect patient')).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.getByText('Connect patient')).toBeEnabled();
  fireEvent.click(screen.getByText('Refresh'));
  expect(await screen.findByText('new@example.test')).toBeVisible();
  expect(screen.getByText('Connect patient')).toBeDisabled();
});
