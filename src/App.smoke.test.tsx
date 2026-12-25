/* @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
const state = vi.hoisted(() => ({ signedIn: true, organization: false }));
vi.mock('./lib/firebase', () => ({ auth: { currentUser: null } }));
vi.mock('./contexts/AuthContext', () => ({ AuthProvider: ({children}: {children: ReactNode}) => children, useAuth: () => ({ user: state.signedIn ? {uid:'test',displayName:'Alice',email:'alice@example.com',role:'staff',emailVerified:true} : null,loading:false,signOut:vi.fn(),signIn:vi.fn(),signUp:vi.fn(),resetPassword:vi.fn(),signInWithGoogle:vi.fn(),saveProfile:vi.fn() }) }));
vi.mock('./api/workspaces', () => ({ workspaceRequest: vi.fn(async (path: string) => path === '/workspaces' ? [{id:'personal:test',name:'Personal workspace',kind:'personal',role:'owner',status:'active',details:{}}, ...(state.organization ? [{id:'org:test',name:'Test clinic',kind:'organization',role:'owner',status:'pending',details:{}}] : [])] : path.endsWith('/organization') ? {reviews:[]} : []) }));
import App from './App';

// Load the real lazy route modules before Testing Library starts its UI timers.
// Otherwise the first test also pays for Vite's cold transforms on CI.
beforeAll(async () => {
  await Promise.all([
    import('./app/WorkspaceGate'),
    import('./app/pages'),
    import('./components/auth/AuthScreen'),
    import('./components/landing/LandingPage'),
  ]);
});

describe('workspace application', () => {
  beforeEach(() => { state.signedIn=true; state.organization=false; sessionStorage.clear(); window.history.replaceState(null,'','/app'); });
  it('shows workspace identity and an honest persisted-data empty state', async () => { render(<App />); expect(await screen.findByRole('heading',{name:'Your workspace'})).toBeInTheDocument(); expect(screen.getByLabelText('Workspace')).toBeInTheDocument(); expect(await screen.findByText('No personal record yet')).toBeInTheDocument(); fireEvent.click(screen.getByRole('button',{name:'Create my record'})); expect(await screen.findByRole('button',{name:'Save my record'})).toBeInTheDocument(); });
  it('makes profile accessible without organization privileges', async () => { window.history.replaceState(null,'','/app/settings'); render(<App />); expect(await screen.findByRole('heading',{name:'My profile'})).toBeInTheDocument(); expect(screen.getByLabelText('Display name')).toHaveValue('Alice'); expect(screen.getByRole('button',{name:'Save changes'})).toBeDisabled(); });
  it('can leave organization review for profile and personal workspace', async () => {
    state.organization=true;
    sessionStorage.setItem('workspace:test','org:test');
    window.history.replaceState(null,'','/app/organization');
    render(<App />);
    expect(await screen.findByRole('heading',{name:'Test clinic'})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'My profile'}));
    expect(await screen.findByRole('heading',{name:'My profile'})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Personal workspace'}));
    expect(await screen.findByRole('heading',{name:'Your workspace'})).toBeInTheDocument();
    expect(screen.getByLabelText('Workspace')).toHaveValue('personal:test');
  });
  it('routes global record search into the registry', async () => {
    render(<App />);
    const search = await screen.findByRole('textbox',{name:'Search workspace records'});
    fireEvent.change(search,{target:{value:'Alice'}});
    fireEvent.click(screen.getByRole('button',{name:'Search records'}));
    await waitFor(() => expect(screen.getByRole('heading',{name:'My personal record'})).toBeInTheDocument());
    expect(window.location.pathname).toBe('/app/patients');
    expect(new URLSearchParams(window.location.search).get('q')).toBe('Alice');
  });
  it('shows activity filters and an honest empty state', async () => {
    window.history.replaceState(null,'','/app/activity');
    render(<App />);
    expect(await screen.findByRole('heading',{name:'Workspace activity'})).toBeInTheDocument();
    expect(screen.getByRole('searchbox',{name:'Search activity'})).toBeInTheDocument();
    expect(await screen.findByRole('heading',{name:'No recorded activity yet'})).toBeInTheDocument();
  });
  it('redirects unauthenticated deep links to sign in', async () => { state.signedIn=false; render(<App />); expect(await screen.findByRole('button',{name:'Sign in with Google'})).toBeInTheDocument(); expect(window.location.pathname).toBe('/login'); });
});

describe('public landing page', () => {
  beforeEach(() => {
    state.signedIn = false;
    window.history.replaceState(null, '', '/');
  });

  it('opens registration directly and keeps the sign-in route in sync', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('link', { name: 'Create an account' }));
    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/signup');
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(await screen.findByRole('heading', { name: 'Welcome Back' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/login');
  });

  it('marks public folders as planned and switches between sample file sets', async () => {
    render(<App />);
    const section = await screen.findByRole('region', { name: 'Public folders' });
    expect(section).toHaveTextContent('Planned feature');
    expect(section).toHaveTextContent('Sample files · Referral letter and Chest X-ray');
    const followUp = screen.getByRole('button', { name: 'Follow-up', pressed: false });
    fireEvent.click(followUp);
    expect(followUp).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Referral' })).toHaveAttribute('aria-pressed', 'false');
    expect(section).toHaveTextContent('Sample files · Visit summary and Lab report');
    expect(window.location.pathname).toBe('/');
  });

  it('lets visitors search a sample registry, inspect a record and try permissions', async () => {
    render(<App />);
    const search = await screen.findByRole('searchbox', { name: 'Search sample patients' });
    fireEvent.change(search, { target: { value: '1043' } });
    expect(screen.queryByText('Ada Okafor')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Tomi Bello/ }));
    expect(screen.getByText('Knee scan')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to registry' }));
    expect(screen.getByRole('searchbox')).toHaveValue('1043');
    fireEvent.click(screen.getByRole('button', { name: /Manage team access/ }));
    const access = screen.getByRole('combobox', { name: /Maya Cole/ });
    fireEvent.change(access, { target: { value: 'None' } });
    expect(access).toHaveValue('None');
  });
});
