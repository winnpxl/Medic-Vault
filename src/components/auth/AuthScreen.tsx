import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeSlash, GoogleLogo } from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext';
import './auth.css';

interface AuthScreenProps {
  onBack?: () => void;
  signup: boolean;
  onSwitch: () => void;
}

type Action = 'google' | 'email' | 'reset';

function authMessage(error: unknown, action: Action) {
  const code = (error as { code?: string })?.code;
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was closed. Try again or use your email.';
    case 'auth/popup-blocked':
      return 'Allow pop-ups for this site to use Google, or sign in with email.';
    case 'auth/unauthorized-domain':
    case 'auth/operation-not-supported-in-this-environment':
      return 'Google sign-in is unavailable here. Open this page in your browser or use email.';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Check your email and password, or use Forgot password to reset it.';
    case 'auth/email-already-in-use':
    case 'auth/account-exists-with-different-credential':
      return 'Try signing in with your original method, or reset your password.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'Try a longer password with uppercase and lowercase letters, numbers and symbols.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Check your internet connection and try again.';
    default:
      return action === 'google' ? 'Google sign-in failed. Try again or use email.' : 'Unable to complete your request. Please try again.';
  }
}

export function AuthScreen({ onBack, signup, onSwitch }: AuthScreenProps) {
  const { signIn, signUp, resetPassword, signInWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [organization, setOrganization] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reset, setReset] = useState(false);
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState<Action | null>(null);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => setSlow(true), 12000);
    return () => window.clearTimeout(timer);
  }, [pending]);

  function switchMode(toReset: boolean) {
    setReset(toReset);
    setSent(false);
    setError('');
    setPassword('');
    setVisible(false);
  }

  async function submit(action: Action) {
    if (pending) return;
    setError('');
    setSlow(false);
    setPending(action);
    try {
      if (action === 'reset') {
        await resetPassword(email.trim());
        setSent(true);
        return;
      }
      if (signup && action === 'email' && !displayName.trim()) {
        setError('Enter your full name.');
        return;
      }
      if (signup && organization) sessionStorage.setItem('account-intent', 'organization');
      else sessionStorage.removeItem('account-intent');
      if (action === 'google') await signInWithGoogle();
      else if (signup) await signUp(email.trim(), password, displayName.trim());
      else await signIn(email.trim(), password);
    } catch (err) {
      if (action === 'reset' && (err as { code?: string })?.code === 'auth/user-not-found') setSent(true);
      else setError(authMessage(err, action));
    } finally {
      setPending(null);
      setSlow(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submit(reset ? 'reset' : 'email');
  }

  return <main className="mv-auth">
    <button className="auth-back" onClick={onBack} disabled={!!pending}><ArrowLeft /> Back</button>
    <section aria-labelledby="auth-heading">
      <img src="/logo.png" alt="Medic Vault" width="46" height="46" />
      <h1 id="auth-heading">{reset ? sent ? 'Check your inbox' : 'Reset password' : signup ? 'Create your account' : 'Welcome Back'}</h1>
      {sent ? <p role="status">If an account exists for <strong>{email}</strong>, you’ll receive a password reset link. Check your spam folder too.</p> : <>
        {reset ? <p>Enter the email you use for Medic Vault.</p> : <>
          <button className="auth-action auth-google" disabled={!!pending} onClick={() => submit('google')}>
            <GoogleLogo weight="bold" /> {pending === 'google' ? 'Continue in the Google window…' : 'Sign in with Google'}
          </button>
          <div className="auth-divider">or use email</div>
        </>}
        <form onSubmit={handleSubmit}>
          {signup && <label>Full name<input name="name" autoComplete="name" required maxLength={160} value={displayName}
            onChange={e => setDisplayName(e.target.value)} /></label>}
          <label>Email address<input name="email" type="email" autoComplete="username" required placeholder="you@example.com"
            value={email} onChange={e => setEmail(e.target.value)} /></label>
          {!reset && <>
            <div className="auth-password">
              <label htmlFor="auth-password">Password</label>
              {!signup && <button type="button" className="auth-link" disabled={!!pending} onClick={() => switchMode(true)}>Forgot password?</button>}
              <input id="auth-password" name="password" type={visible ? 'text' : 'password'} required minLength={signup ? 8 : undefined}
                placeholder={signup ? 'At least 8 characters' : undefined} autoComplete={signup ? 'new-password' : 'current-password'}
                value={password} onChange={e => setPassword(e.target.value)} />
              <button type="button" className="auth-eye" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
                {visible ? <EyeSlash /> : <Eye />}
              </button>
            </div>
            {signup && <label className="auth-check"><input type="checkbox" checked={organization}
              onChange={e => setOrganization(e.target.checked)} /> Set up a clinic after signing up</label>}
          </>}
          {error && <p role="alert">{error}</p>}
          {slow && <p role="status">{pending === 'google' ? 'No Google window? Check your pop-up settings, then ' : 'This is taking longer than expected. '}
            <button type="button" className="auth-link" onClick={() => window.location.reload()}>Reload to try again</button></p>}
          <button className="auth-action" disabled={!!pending} type="submit">
            {reset ? pending === 'reset' ? 'Sending link…' : 'Send reset link'
              : signup ? pending === 'email' ? 'Creating account…' : 'Create account'
              : pending === 'email' ? 'Signing in…' : 'Sign In'}
          </button>
        </form>
      </>}
      <div className="auth-switch">
        {reset ? <button className="auth-link" disabled={!!pending} onClick={() => switchMode(false)}>Back to sign in</button> : <>
          {signup ? 'Already have an account?' : 'New to Medic Vault?'}{' '}
          <button className="auth-link" disabled={!!pending} onClick={() => { switchMode(false); onSwitch(); }}>
            {signup ? 'Sign In' : 'Create an account'}
          </button>
        </>}
      </div>
    </section>
  </main>;
}
