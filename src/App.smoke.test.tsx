/* @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
const state = vi.hoisted(() => ({ signedIn: true }));
vi.mock('./contexts/AuthContext', () => ({ AuthProvider: ({children}: {children: ReactNode}) => children, useAuth: () => ({ user: state.signedIn ? {uid:'test',displayName:'Alice',email:'alice@example.com',role:'staff',emailVerified:true} : null,loading:false,signOut:vi.fn(),signIn:vi.fn(),signUp:vi.fn(),resetPassword:vi.fn(),signInWithGoogle:vi.fn(),saveProfile:vi.fn() }) }));
vi.mock('./api/workspaces', () => ({ workspaceRequest: vi.fn(async (path: string) => path === '/workspaces' ? [{id:'personal:test',name:'Personal workspace',kind:'personal',role:'owner',status:'active',details:{}}] : []) }));
import App from './App';
describe('workspace application', () => {
  beforeEach(() => { state.signedIn=true; sessionStorage.clear(); window.history.replaceState(null,'','/app'); });
  it('shows workspace identity and an honest persisted-data empty state', async () => { render(<App />); expect(await screen.findByRole('heading',{name:'Your workspace'})).toBeInTheDocument(); expect(screen.getByLabelText('Workspace')).toBeInTheDocument(); expect(await screen.findByText('No personal record yet')).toBeInTheDocument(); fireEvent.click(screen.getByRole('button',{name:'Create my record'})); expect(await screen.findByRole('button',{name:'Save my record'})).toBeInTheDocument(); });
  it('makes profile accessible without organization privileges', async () => { window.history.replaceState(null,'','/app/settings'); render(<App />); expect(await screen.findByRole('heading',{name:'My profile'})).toBeInTheDocument(); expect(screen.getByLabelText('Display name')).toHaveValue('Alice'); expect(screen.getByRole('button',{name:'Save changes'})).toBeDisabled(); });
  it('redirects unauthenticated deep links to sign in', async () => { state.signedIn=false; render(<App />); expect(await screen.findByRole('button',{name:'Sign in with Google'})).toBeInTheDocument(); expect(window.location.pathname).toBe('/login'); });
});
