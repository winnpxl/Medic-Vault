import { initializeApp } from 'firebase/app';
import { getAuth, browserLocalPersistence, connectAuthEmulator, setPersistence } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const localDemo = import.meta.env.DEV && firebaseConfig.projectId === 'demo-medic-vault';
if (localDemo) connectAuthEmulator(auth, 'http://127.0.0.1:9099');

// Keep the session in localStorage (see lib/session.ts, which reads it to skip the landing page).
setPersistence(auth, browserLocalPersistence).catch((error) => {
  console.error('Auth persistence error:', error);
});
