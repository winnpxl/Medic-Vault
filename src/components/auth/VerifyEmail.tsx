import { useCallback, useEffect, useRef, useState } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import { useAuth } from '../../contexts/AuthContext';
import { auth } from '../../lib/firebase';
import './auth.css';

export function VerifyEmail({ onVerified }: { onVerified: (uid: string) => void }) {
  const { user, signOut, verificationError } = useAuth();
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState<'check' | 'resend' | null>(null);
  const checking = useRef(false);

  const check = useCallback(async (automatic: boolean) => {
    const account = auth.currentUser;
    if (checking.current || !account || account.uid !== user?.uid) return;
    checking.current = true;
    setPending('check');
    try {
      await account.reload();
      if (account.emailVerified) {
        await account.getIdToken(true);
        if (auth.currentUser === account) onVerified(account.uid);
      } else if (!automatic) setMessage('Open the link in your inbox first, then try again.');
    } catch {
      setMessage('Unable to check verification. Try again.');
    } finally {
      checking.current = false;
      setPending(null);
    }
  }, [user?.uid, onVerified]);

  useEffect(() => {
    const onFocus = () => { if (!document.hidden) void check(true); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [check]);

  async function resend() {
    const account = auth.currentUser;
    if (!account || account.uid !== user?.uid) return;
    setPending('resend');
    try {
      await sendEmailVerification(account);
      setMessage('Email sent. Check your inbox and spam folder.');
    } catch {
      setMessage('Unable to resend now. Wait a moment and try again.');
    } finally {
      setPending(null);
    }
  }

  return <main className="mv-auth">
    <section className="auth-verification">
      <img src="/logo.png" alt="Medic Vault" width="46" height="46" />
      <h1>Verify your email</h1>
      <p>Open the link sent to <strong>{user?.email}</strong>. Return to this tab to continue.</p>
      {(message || verificationError) && <p role="status">{message || verificationError}</p>}
      <button className="auth-action" disabled={!!pending} onClick={() => check(false)}>
        {pending === 'check' ? 'Checking…' : 'I have verified my email'}
      </button>
      <button className="auth-action auth-google" disabled={!!pending} onClick={resend}>
        {pending === 'resend' ? 'Sending…' : 'Resend email'}
      </button>
      <button className="auth-link" onClick={() => signOut()}>Sign out</button>
    </section>
  </main>;
}
