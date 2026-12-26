import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithPopup,
  GoogleAuthProvider,
  sendEmailVerification,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { loadFirestore } from '../lib/firestore';
import { User, AuthContextType } from '../types';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const [verificationError, setVerificationError] = useState('');
  const registration = useRef<{ email: string; name: string } | null>(null);

  useEffect(() => {
    let revision = 0;
    let previousUid: string | undefined;
    const unsubscribe = onAuthStateChanged(auth, (account: FirebaseUser | null) => {
      const current = ++revision;
      if (previousUid !== account?.uid) {
        queryClient.clear();
        setVerificationError('');
      }
      previousUid = account?.uid;
      setLoading(false);
      if (!account) {
        setUser(null);
        return;
      }

      // Firebase can notify the observer before createUser returns.
      const pending = registration.current;
      const name = pending && pending.email === account.email?.toLowerCase() ? pending.name : account.displayName;
      const identity: User = {
        uid: account.uid,
        email: account.email || '',
        emailVerified: account.emailVerified,
        displayName: name || '',
        role: 'staff',
        createdAt: account.metadata.creationTime || new Date().toISOString(),
        lastLogin: new Date().toISOString(),
      };
      // The API checks the Firebase token and membership. A profile outage must
      // never hold up sign-in, sign-out, or the email verification screen.
      setUser(identity);
      const active = () => revision === current && auth.currentUser?.uid === account.uid;
      async function syncProfile() {
        const { fs, db } = await loadFirestore();
        if (!active()) return;
        const ref = fs.doc(db, 'users', identity.uid);
        const apply = (data: Partial<User>) => {
          if (!active()) return;
          setUser(prev => prev?.uid === identity.uid ? {
            ...prev,
            displayName: data.displayName || prev.displayName,
            photoData: data.photoData || null,
            createdAt: data.createdAt || prev.createdAt,
            role: data.role || 'staff',
          } : prev);
        };
        const cached = await fs.getDocFromCache(ref).catch(() => null);
        if (cached?.exists()) apply(cached.data());
        if (!active()) return;
        const profile = await fs.runTransaction(db, async tx => {
          const snapshot = await tx.get(ref);
          if (!active()) return;
          if (snapshot.exists()) {
            tx.update(ref, { lastLogin: identity.lastLogin });
            return snapshot.data();
          }
          tx.set(ref, identity);
        });
        if (profile) apply(profile);
      }
      void syncProfile().catch(() => {
        if (active()) console.warn('Profile sync unavailable. Using the signed-in Firebase account.');
      });
    });
    return () => { revision++; unsubscribe(); };
  }, [queryClient]);

  const signUp = async (email: string, password: string, displayName: string) => {
    registration.current = { email: email.trim().toLowerCase(), name: displayName.trim() };
    try {
      const { user: account } = await createUserWithEmailAndPassword(auth, email.trim(), password);
      void updateProfile(account, { displayName: displayName.trim() }).catch(() =>
        console.warn('Could not sync the account name.'));
      try {
        await sendEmailVerification(account);
      } catch {
        if (auth.currentUser?.uid === account.uid) {
          setVerificationError('Your account was created, but the email could not be sent. Select Resend email.');
        }
      }
    } finally {
      registration.current = null;
    }
  };

  const signIn = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    setUser(null);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const saveProfile = async (displayName: string, photoData: string | null) => {
    const current = auth.currentUser;
    if (!current || !user) throw new Error('Sign in again to update your profile.');
    if (!displayName.trim() || displayName.trim().length > 160) throw new Error('Enter a name between 1 and 160 characters.');
    if (photoData && (!photoData.startsWith('data:image/jpeg;base64,') || photoData.length > 200000)) throw new Error('Choose a smaller picture.');
    const { fs, db } = await loadFirestore();
    await fs.updateDoc(fs.doc(db, 'users', current.uid), { displayName: displayName.trim(), photoData });
    if (auth.currentUser?.uid === current.uid) setUser(prev => prev ? { ...prev, displayName: displayName.trim(), photoData } : prev);
  };

  const value: AuthContextType = {
    verificationError,
    saveProfile,
    user,
    loading,
    signIn,
    signUp,
    signOut,
    resetPassword,
    signInWithGoogle,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
