import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: 'officialhomingo.firebasestorage.app',
  messagingSenderId: '695712584490',
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: 'G-K9PQXM3W6Q',
};

const missingConfig = Object.entries(firebaseConfig)
  .filter(([, value]) => !value)
  .map(([key]) => key);

export const firebaseConfigured = missingConfig.length === 0;
export const firebaseConfigError = firebaseConfigured
  ? null
  : `Missing Firebase configuration: ${missingConfig.join(', ')}`;

export const firebaseAuth = firebaseConfigured
  ? getAuth(getApps().length ? getApp() : initializeApp(firebaseConfig))
  : null;
