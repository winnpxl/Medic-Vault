/* @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './AuthContext';
import { AuthScreen } from '../components/auth/AuthScreen';
import { VerifyEmail } from '../components/auth/VerifyEmail';

const fake = vi.hoisted(() => {
  const account = {
    uid: 'test', email: 'test@example.test', displayName: 'Tester', metadata: {},
    emailVerified: true, reload: vi.fn(), getIdToken: vi.fn(),
  };
  return {
    account,
    auth: { currentUser: null as typeof account | null },
    observe: (_account: typeof account | null) => {},
    firestore: vi.fn(), popup: vi.fn(), reset: vi.fn(), email: vi.fn(), verify: vi.fn(),
  };
});

vi.mock('../lib/firebase', () => ({ auth: fake.auth }));
vi.mock('../lib/firestore', () => ({ loadFirestore: fake.firestore }));
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, callback: typeof fake.observe) => {
    fake.observe = callback;
    callback(fake.auth.currentUser);
    return () => {};
  },
  GoogleAuthProvider: class {},
  signInWithPopup: fake.popup,
  signInWithEmailAndPassword: fake.email,
  sendPasswordResetEmail: fake.reset,
  sendEmailVerification: fake.verify,
  createUserWithEmailAndPassword: async () => {
    fake.auth.currentUser = fake.account;
    fake.observe(fake.account);
    return { user: fake.account };
  },
  updateProfile: async () => {},
}));

function Entry({ signup = false }: { signup?: boolean }) {
  const { user, loading } = useAuth();
  if (loading) return <>Loading</>;
  if (!user) return <AuthScreen signup={signup} onSwitch={() => {}} />;
  if (!user.emailVerified) return <VerifyEmail onVerified={() => {}} />;
  return <h1>{user.displayName}</h1>;
}

function open(signup = false) {
  fake.firestore.mockReturnValue(new Promise(() => {}));
  render(<QueryClientProvider client={new QueryClient()}><AuthProvider><Entry signup={signup} /></AuthProvider></QueryClientProvider>);
}

afterEach(() => {
  vi.clearAllMocks();
  fake.auth.currentUser = null;
  fake.account.emailVerified = true;
  sessionStorage.clear();
});

describe('authentication', () => {
  it('renders a restored account while Firestore is still loading and clears it on sign-out', () => {
    fake.auth.currentUser = fake.account;
    open();
    expect(screen.getByRole('heading')).toHaveTextContent('Tester');
    expect(fake.firestore).toHaveBeenCalledOnce();
    act(() => { fake.auth.currentUser = null; fake.observe(null); });
    expect(screen.getByRole('heading')).toHaveTextContent('Welcome Back');
  });

  it('continues directly from Google while the only profile read is pending', async () => {
    fake.popup.mockImplementationOnce(async () => {
      fake.auth.currentUser = fake.account;
      fake.observe(fake.account);
    });
    open();
    fireEvent.click(screen.getByRole('button', { name: /with Google/ }));
    expect(await screen.findByRole('heading', { name: 'Tester' })).toBeVisible();
    expect(fake.firestore).toHaveBeenCalledOnce();
  });

  it('recovers from a blocked popup and submits password reset with Enter', async () => {
    fake.popup.mockRejectedValueOnce({ code: 'auth/popup-blocked' });
    open();
    fireEvent.click(screen.getByRole('button', { name: /with Google/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Allow pop-ups');
    fireEvent.click(screen.getByText('Forgot password?'));
    const email = screen.getByLabelText('Email address');
    fireEvent.change(email, { target: { value: fake.account.email } });
    fireEvent.submit(email.closest('form')!);
    expect(await screen.findByRole('status')).toHaveTextContent('If an account exists');
    expect(fake.reset).toHaveBeenCalledWith(fake.auth, fake.account.email);
    expect(fake.email).not.toHaveBeenCalled();
  });

  it('shows a resend option when account creation succeeds but verification delivery fails', async () => {
    fake.account.emailVerified = false;
    fake.verify.mockRejectedValueOnce(new Error('mail offline'));
    open(true);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: fake.account.email } });
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Test user' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'example only' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('status')).toHaveTextContent('account was created');
    fireEvent.click(screen.getByText('Resend email'));
    expect(await screen.findByText(/Email sent/)).toBeInTheDocument();
    expect(fake.verify).toHaveBeenCalledTimes(2);
  });
});
