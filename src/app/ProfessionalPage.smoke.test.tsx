/* @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { workspaceRequest } from '../api/workspaces';
import ProfessionalPage from './ProfessionalPage';
import { WorkspaceContext } from './WorkspaceContext';

vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'doctor' } }) }));
vi.mock('../api/workspaces', () => ({ workspaceRequest: vi.fn() }));

const api = vi.mocked(workspaceRequest);
const personal = { id: 'self', kind: 'personal', name: 'Personal', role: 'owner', status: 'active', details: {} } as const;
const practice = { id: 'a', name: 'Clinic A', institutionActive: true, membership: 'active', assigned: true, eligible: true };
const other = { ...practice, id: 'b', name: 'Clinic B', assigned: false, eligible: false };
const profile = { credential: 'verified', expiresAt: '2030-01-01T09:00:00Z', practices: [practice, other], checkedAt: '2026-12-28T09:00:00Z' };
const openPersonal = vi.fn();
function open(identityDemo = true) {
  render(<QueryClientProvider client={new QueryClient()}>
    <WorkspaceContext.Provider value={{ ...personal, identityDemo }}>
      <MemoryRouter initialEntries={['/app/professional']}>
        <Routes>
          <Route element={<Outlet context={openPersonal} />}>
            <Route path="/app/professional" element={<ProfessionalPage />} />
            <Route path="/app" element={<p>Overview</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </WorkspaceContext.Provider>
  </QueryClientProvider>);
}
beforeEach(() => vi.resetAllMocks());

it('does not request a profile outside the demo', async () => {
  open(false);
  expect(await screen.findByText('Overview')).toBeVisible();
  expect(api).not.toHaveBeenCalled();
});

it('uses the selected practice, clears prior results on edit and aborts a check on practice change', async () => {
  api.mockResolvedValueOnce(profile).mockResolvedValueOnce({ eligible: true })
    .mockImplementationOnce(() => new Promise(() => {}));
  open();
  const field = await screen.findByLabelText('Demo record ID');
  fireEvent.change(field, { target: { value: 'sample' } });
  fireEvent.click(screen.getByText('Check assignment'));
  expect(await screen.findByText(/Assignment confirmed/)).toBeVisible();
  expect(api).toHaveBeenCalledWith('/me/professional/check', 'POST', { workspaceId: 'a', patientId: 'sample' }, expect.anything());
  fireEvent.change(field, { target: { value: 'another' } });
  expect(screen.queryByText(/Assignment confirmed/)).toBeNull();
  fireEvent.click(screen.getByText('Check assignment'));
  const signal = api.mock.calls[2][3];
  fireEvent.click(screen.getByRole('button', { name: 'Clinic B' }));
  expect(signal?.aborted).toBe(true);
  expect(screen.getByText('None active')).toBeVisible();
  expect(screen.queryByLabelText('Demo record ID')).toBeNull();
});

it('removes the form after expiry and keeps Personal available after a failed refresh', async () => {
  api.mockResolvedValueOnce(profile)
    .mockResolvedValueOnce({ ...profile, credential: 'expired', practices: [{ ...practice, eligible: false }] })
    .mockRejectedValueOnce(new Error('Unavailable'));
  open();
  expect(await screen.findByLabelText('Demo record ID')).toBeVisible();
  fireEvent.click(screen.getByText('Refresh'));
  expect(await screen.findByText('Expired')).toBeVisible();
  expect(screen.queryByText('Check assignment')).toBeNull();
  fireEvent.click(screen.getByText('Refresh'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not verify');
  expect(screen.queryByText('Expired')).toBeNull();
  fireEvent.click(screen.getByText('Return to Personal'));
  expect(openPersonal).toHaveBeenCalledOnce();
});

it('does not silently switch to a different clinic if the selected membership disappears', async () => {
  api.mockResolvedValueOnce(profile).mockResolvedValueOnce({ ...profile, practices: [practice] });
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'Clinic B' }));
  fireEvent.click(screen.getByText('Refresh'));
  expect(await screen.findByText(/selected practice is unavailable/)).toBeVisible();
  expect(screen.queryByText('Check assignment')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Clinic A' }));
  expect(screen.getByText('Check assignment')).toBeVisible();
});
