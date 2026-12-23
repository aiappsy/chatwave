import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  normalizeUsername,
  usernameSchema,
  type UserProfile,
} from '@chatwave/shared';
import { getFirebaseClients } from './index.js';

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const { db } = getFirebaseClients();
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    uid,
    username: String(data.username || ''),
    displayName: String(data.displayName || ''),
    photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : '',
    about: typeof data.about === 'string' ? data.about : '',
    createdAt: data.createdAt,
  };
}

export interface ClaimProfileInput {
  uid: string;
  username: string;
  displayName: string;
  about?: string;
  photoUrl?: string;
}

export async function claimUsernameAndCreateProfile(
  input: ClaimProfileInput
): Promise<UserProfile> {
  const normalized = normalizeUsername(input.username);
  const parsedUsername = usernameSchema.safeParse(normalized);
  if (!parsedUsername.success) {
    throw new Error(parsedUsername.error.issues[0]?.message || 'Invalid username');
  }

  const displayName = input.displayName.trim();
  if (!displayName) {
    throw new Error('Display name is required');
  }

  const { db } = getFirebaseClients();
  const usernameRef = doc(db, 'usernames', normalized);
  const userRef = doc(db, 'users', input.uid);

  await runTransaction(db, async (tx) => {
    const existingUsername = await tx.get(usernameRef);
    if (existingUsername.exists()) {
      const ownerUid = existingUsername.data().uid;
      if (ownerUid !== input.uid) {
        throw new Error(`@${normalized} is already taken. Try another username.`);
      }
    }

    tx.set(usernameRef, { uid: input.uid });
    tx.set(userRef, {
      username: normalized,
      displayName,
      about: (input.about || '').trim().slice(0, 160),
      photoUrl: input.photoUrl || '',
      createdAt: serverTimestamp(),
    });
  });

  return {
    uid: input.uid,
    username: normalized,
    displayName,
    about: (input.about || '').trim().slice(0, 160),
    photoUrl: input.photoUrl || '',
  };
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName?: string; about?: string; photoUrl?: string }
): Promise<void> {
  const { db } = getFirebaseClients();
  const payload: Record<string, string> = {};
  if (updates.displayName !== undefined) payload.displayName = updates.displayName.trim().slice(0, 60);
  if (updates.about !== undefined) payload.about = updates.about.trim().slice(0, 160);
  if (updates.photoUrl !== undefined) payload.photoUrl = updates.photoUrl;
  if (Object.keys(payload).length === 0) return;
  await updateDoc(doc(db, 'users', uid), payload);
}

export async function uploadAvatar(uid: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Avatar must be smaller than 5 MB.');
  }
  const { storage } = getFirebaseClients();
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const avatarRef = ref(storage, `avatars/${uid}/profile.${ext}`);
  await uploadBytes(avatarRef, file, { contentType: file.type });
  return getDownloadURL(avatarRef);
}

export async function findUserByUsername(rawUsername: string): Promise<UserProfile | null> {
  const normalized = normalizeUsername(rawUsername);
  if (!usernameSchema.safeParse(normalized).success) return null;

  const { db } = getFirebaseClients();
  const usernameSnap = await getDoc(doc(db, 'usernames', normalized));
  if (!usernameSnap.exists()) return null;

  const uid = String(usernameSnap.data().uid || '');
  if (!uid) return null;
  return getUserProfile(uid);
}
