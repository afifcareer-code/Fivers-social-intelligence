'use client';

import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<boolean> {
  if (connectionTested) return true;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

export interface FormattedAuthError {
  code: string;
  message: string;
  unauthorizedHostname?: string;
}

export function formatFirebaseAuthError(error: unknown): FormattedAuthError {
  const rawCode =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  const code =
    rawCode ||
    rawMessage.match(/\((auth\/[a-z0-9-]+)\)/i)?.[1] ||
    'auth/unknown';

  const hostname =
    typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/unauthorized-domain') {
    return {
      code,
      unauthorizedHostname: hostname,
      message: `Domain "${hostname}" belum didaftarkan di Firebase Authorized Domains. Tambahkan domain ini di Firebase Console → Authentication → Settings → Authorized domains agar Google Login bisa dipakai.`,
    };
  }
  if (code === 'auth/popup-blocked') {
    return {
      code,
      message:
        'Popup login diblokir oleh browser. Izinkan popup untuk situs ini lalu klik Sign In lagi.',
    };
  }
  if (code === 'auth/popup-closed-by-user') {
    return {
      code,
      message: 'Jendela login Google ditutup sebelum selesai. Silakan coba lagi.',
    };
  }
  if (code === 'auth/cancelled-popup-request') {
    return {
      code,
      message: 'Permintaan login sebelumnya dibatalkan. Silakan klik tombol Sign In sekali lagi.',
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      code,
      message: 'Koneksi jaringan ke Firebase Auth gagal. Periksa internet Anda lalu coba lagi.',
    };
  }

  return {
    code,
    message: rawMessage || 'Google Sign-In gagal. Silakan coba lagi.',
  };
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function connectYouTubeViaGoogleSignIn(): Promise<{
  user: User;
  accessToken: string;
}> {
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/youtube.readonly');
  provider.addScope('https://www.googleapis.com/auth/yt-analytics.readonly');
  provider.setCustomParameters({
    prompt: 'consent select_account',
    include_granted_scopes: 'true',
  });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;
  if (!accessToken) {
    throw new Error(
      'Google Sign-In succeeded, but no YouTube OAuth access token was returned. Please grant YouTube permissions when prompted.'
    );
  }
  return { user: result.user, accessToken };
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}
