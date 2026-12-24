import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  setPersistence,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  initializeFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  {
    experimentalAutoDetectLongPolling: true,
  },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);

void setPersistence(auth, browserLocalPersistence).catch(() => {
  // Ignore persistence warning in restricted environments
});

void getRedirectResult(auth).catch(() => {
  // Ignore redirect completion errors on initial check
});

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    const code = (error as { code?: string })?.code ?? '';
    const message = error instanceof Error ? error.message : String(error);
    if (
      code === 'unavailable' ||
      message.includes('the client is offline')
    ) {
      // Transient network or proxy interruption; Firestore retries automatically in the background.
      console.warn('Firestore temporarily unreachable; retrying connection in background.');
    }
  }
}

testConnection();

function isInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isProviderDisabledError(err: unknown): boolean {
  const code = (err as { code?: string })?.code ?? '';
  return (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/admin-restricted-operation'
  );
}

export function formatFirebaseAuthError(
  err: unknown,
  context: 'local' | 'email' | 'google' = 'email'
): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      if (context === 'local') {
        return 'Local Partner sessions require enabling Anonymous sign-in in your Firebase Console (Authentication → Sign-in method → Anonymous).';
      }
      if (context === 'email') {
        return 'Email sign-in requires enabling Email/Password in your Firebase Console (Authentication → Sign-in method → Email/Password).';
      }
      return 'This sign-in method is not enabled in your Firebase Console yet.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/email-already-in-use':
    case 'auth/credential-already-in-use':
      return 'That account is already registered. Use Sign In instead, or try a different email.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Double-check your details and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts right now. Wait a moment and try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Allow popups or use Email / Start Locally.';
    case 'auth/network-request-failed':
      return 'Network error while connecting. Check your connection and try again.';
    default:
      if (err instanceof Error && err.message && !err.message.startsWith('Firebase:')) {
        return err.message;
      }
      return 'Unable to complete sign-in right now. Please try again.';
  }
}

export async function signInLocally() {
  try {
    await setPersistence(auth, browserLocalPersistence);
    return await signInAnonymously(auth);
  } catch (err) {
    throw Object.assign(new Error(formatFirebaseAuthError(err, 'local')), {
      code: (err as { code?: string })?.code,
    });
  }
}

export async function signInWithEmail(email: string, password: string) {
  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
    throw new Error('Please enter both your email and password.');
  }
  try {
    await setPersistence(auth, browserLocalPersistence);
    return await signInWithEmailAndPassword(auth, cleanEmail, password);
  } catch (err) {
    throw Object.assign(new Error(formatFirebaseAuthError(err, 'email')), {
      code: (err as { code?: string })?.code,
    });
  }
}

export async function signUpWithEmail(email: string, password: string) {
  const cleanEmail = email.trim();
  if (!cleanEmail) {
    throw new Error('Please enter your email address.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }
  try {
    await setPersistence(auth, browserLocalPersistence);
    return await createUserWithEmailAndPassword(auth, cleanEmail, password);
  } catch (err) {
    throw Object.assign(new Error(formatFirebaseAuthError(err, 'email')), {
      code: (err as { code?: string })?.code,
    });
  }
}

export async function linkLocalAccountWithEmail(email: string, password: string) {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('No active local session found to back up.');
  }
  const cleanEmail = email.trim();
  if (!cleanEmail) {
    throw new Error('Please enter an email address.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }
  try {
    const credential = EmailAuthProvider.credential(cleanEmail, password);
    const result = await linkWithCredential(current, credential);
    await result.user.reload();
    return result;
  } catch (err) {
    throw Object.assign(new Error(formatFirebaseAuthError(err, 'email')), {
      code: (err as { code?: string })?.code,
    });
  }
}

export async function linkLocalAccountWithGoogle() {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('No active local session found to back up.');
  }
  try {
    await setPersistence(auth, browserLocalPersistence);
    const result = await linkWithPopup(current, googleProvider);
    await result.user.reload();
    return result;
  } catch (err) {
    throw Object.assign(new Error(formatFirebaseAuthError(err, 'google')), {
      code: (err as { code?: string })?.code,
    });
  }
}

export async function signInWithGoogle() {
  try {
    await setPersistence(auth, browserLocalPersistence);
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    if (
      !isInIframe() &&
      (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
    ) {
      return signInWithRedirect(auth, googleProvider);
    }
    throw Object.assign(new Error(formatFirebaseAuthError(err, 'google')), {
      code,
    });
  }
}

export async function signOutUser() {
  return firebaseSignOut(auth);
}
