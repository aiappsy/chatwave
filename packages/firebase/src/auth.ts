import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { getFirebaseClients } from './index.js';

export type AuthUser = Pick<User, 'uid' | 'email' | 'displayName' | 'photoURL'>;

function toAuthUser(user: User | null): AuthUser | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
  };
}

export function subscribeAuthState(callback: (user: AuthUser | null) => void): () => void {
  const { auth } = getFirebaseClients();
  return onAuthStateChanged(auth, (user) => callback(toAuthUser(user)));
}

export async function signUpWithEmail(email: string, password: string): Promise<AuthUser> {
  const { auth } = getFirebaseClients();
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  return toAuthUser(cred.user)!;
}

export async function signInWithEmail(email: string, password: string): Promise<AuthUser> {
  const { auth } = getFirebaseClients();
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return toAuthUser(cred.user)!;
}

export async function signInWithGoogle(): Promise<AuthUser> {
  const { auth } = getFirebaseClients();
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  return toAuthUser(cred.user)!;
}

export async function signOutUser(): Promise<void> {
  const { auth } = getFirebaseClients();
  await signOut(auth);
}
