import {
  addDoc,
  arrayUnion,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseClients } from './index.js';

export interface CallRecord {
  id: string;
  callerId: string;
  participantIds: string[];
  kind: 'audio' | 'video';
  status: 'ringing' | 'active' | 'ended' | 'missed';
  startedAt?: unknown;
  endedAt?: unknown;
}

export async function createCallRecord(
  callerId: string,
  calleeId: string,
  kind: 'audio' | 'video'
): Promise<string> {
  const { db } = getFirebaseClients();
  const ref = await addDoc(collection(db, 'calls'), {
    callerId,
    participantIds: [callerId, calleeId].sort(),
    kind,
    status: 'ringing',
    startedAt: serverTimestamp(),
    endedAt: null,
  });
  return ref.id;
}

export async function updateCallStatus(
  callId: string,
  status: CallRecord['status']
): Promise<void> {
  const { db } = getFirebaseClients();
  await updateDoc(doc(db, 'calls', callId), {
    status,
    ...(status === 'ended' || status === 'missed' ? { endedAt: serverTimestamp() } : {}),
  });
}

export interface StoryRecord {
  id: string;
  authorId: string;
  text: string;
  storagePath?: string;
  expiresAt: number;
  viewedBy: string[];
}

export async function createTextStory(authorId: string, text: string): Promise<string> {
  const clean = text.trim().slice(0, 280);
  if (!clean) throw new Error('Story text is required.');
  const { db } = getFirebaseClients();
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  const ref = await addDoc(collection(db, 'stories'), {
    authorId,
    text: clean,
    storagePath: null,
    createdAt: serverTimestamp(),
    expiresAt,
    viewedBy: [authorId],
  });
  return ref.id;
}

export function subscribeActiveStories(onChange: (stories: StoryRecord[]) => void): Unsubscribe {
  const { db } = getFirebaseClients();
  const q = query(
    collection(db, 'stories'),
    where('expiresAt', '>', Date.now()),
    orderBy('expiresAt', 'asc'),
    limit(40)
  );
  return onSnapshot(q, (snap) => {
    onChange(
      snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          authorId: String(data.authorId || ''),
          text: typeof data.text === 'string' ? data.text : '',
          storagePath: typeof data.storagePath === 'string' ? data.storagePath : undefined,
          expiresAt: Number(data.expiresAt || 0),
          viewedBy: Array.isArray(data.viewedBy) ? data.viewedBy.map(String) : [],
        };
      })
    );
  });
}

export async function markStoryViewed(storyId: string, uid: string): Promise<void> {
  const { db } = getFirebaseClients();
  await updateDoc(doc(db, 'stories', storyId), { viewedBy: arrayUnion(uid) });
}
