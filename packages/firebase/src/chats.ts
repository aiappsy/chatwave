import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  formatMessagePreview,
  type ChatSummary,
  type Message,
  type MessageType,
} from '@chatwave/shared';
import { getFirebaseClients } from './index.js';

export function buildDmChatId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('__');
}

export async function getOrCreateDmChat(
  currentUid: string,
  otherUid: string
): Promise<string> {
  const { db } = getFirebaseClients();
  const chatId = buildDmChatId(currentUid, otherUid);
  const chatRef = doc(db, 'chats', chatId);
  const snap = await getDoc(chatRef);
  if (snap.exists()) return chatId;

  const batch = writeBatch(db);
  batch.set(chatRef, {
    type: 'dm',
    memberIds: [currentUid, otherUid].sort(),
    title: '',
    lastMessagePreview: 'Chat started',
    lastMessageAt: serverTimestamp(),
    createdBy: currentUid,
  });
  batch.set(doc(db, 'chats', chatId, 'members', currentUid), {
    role: 'admin',
    joinedAt: serverTimestamp(),
    lastReadAt: serverTimestamp(),
  });
  batch.set(doc(db, 'chats', chatId, 'members', otherUid), {
    role: 'member',
    joinedAt: serverTimestamp(),
    lastReadAt: null,
  });
  const sysMsgRef = doc(collection(db, 'chats', chatId, 'messages'));
  batch.set(sysMsgRef, {
    senderId: currentUid,
    type: 'system',
    text: 'Conversation started',
    sentAt: serverTimestamp(),
    deliveredTo: [currentUid],
    readBy: [currentUid],
    deletedForAll: false,
  });
  await batch.commit();
  return chatId;
}

export async function createGroupChat(
  creatorUid: string,
  title: string,
  memberUids: string[]
): Promise<string> {
  const cleanTitle = title.trim().slice(0, 80);
  if (!cleanTitle) throw new Error('Group title is required.');
  const uniqueMembers = Array.from(new Set([creatorUid, ...memberUids.filter(Boolean)]));
  if (uniqueMembers.length < 2) {
    throw new Error('Add at least one other member to create a group.');
  }

  const { db } = getFirebaseClients();
  const chatRef = doc(collection(db, 'chats'));
  const batch = writeBatch(db);
  batch.set(chatRef, {
    type: 'group',
    memberIds: uniqueMembers,
    title: cleanTitle,
    lastMessagePreview: `Created "${cleanTitle}"`,
    lastMessageAt: serverTimestamp(),
    createdBy: creatorUid,
  });
  for (const uid of uniqueMembers) {
    batch.set(doc(db, 'chats', chatRef.id, 'members', uid), {
      role: uid === creatorUid ? 'admin' : 'member',
      joinedAt: serverTimestamp(),
      lastReadAt: uid === creatorUid ? serverTimestamp() : null,
    });
  }
  const sysMsgRef = doc(collection(db, 'chats', chatRef.id, 'messages'));
  batch.set(sysMsgRef, {
    senderId: creatorUid,
    type: 'system',
    text: `Group "${cleanTitle}" created`,
    sentAt: serverTimestamp(),
    deliveredTo: [creatorUid],
    readBy: [creatorUid],
    deletedForAll: false,
  });
  await batch.commit();
  return chatRef.id;
}

export function subscribeUserChats(
  uid: string,
  onChange: (chats: ChatSummary[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const { db } = getFirebaseClients();
  const q = query(
    collection(db, 'chats'),
    where('memberIds', 'array-contains', uid),
    orderBy('lastMessageAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const chats: ChatSummary[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          type: data.type === 'group' ? 'group' : 'dm',
          memberIds: Array.isArray(data.memberIds) ? data.memberIds.map(String) : [],
          title: typeof data.title === 'string' ? data.title : '',
          lastMessagePreview: typeof data.lastMessagePreview === 'string' ? data.lastMessagePreview : '',
          lastMessageAt: data.lastMessageAt,
          createdBy: String(data.createdBy || ''),
        };
      });
      onChange(chats);
    },
    (err) => onError?.(err)
  );
}

export interface ExtendedMessage extends Message {
  replyToId?: string;
  replyToPreview?: string;
  fileName?: string;
}

export function subscribeChatMessages(
  chatId: string,
  onChange: (messages: ExtendedMessage[]) => void,
  onError?: (err: Error) => void,
  pageSize = 50
): Unsubscribe {
  const { db } = getFirebaseClients();
  // Fetch the latest `pageSize` messages in descending order, then reverse
  // for chronological (oldest → newest) rendering in the UI.
  const q = query(
    collection(db, 'chats', chatId, 'messages'),
    orderBy('sentAt', 'desc'),
    limit(pageSize)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ExtendedMessage[] = snap.docs.reverse().map((d) => {
        const data = d.data();
        return {
          id: d.id,
          senderId: String(data.senderId || ''),
          type: (data.type as MessageType) || 'text',
          text: typeof data.text === 'string' ? data.text : '',
          storagePath: typeof data.storagePath === 'string' ? data.storagePath : undefined,
          sentAt: data.sentAt,
          deliveredTo: Array.isArray(data.deliveredTo) ? data.deliveredTo.map(String) : [],
          readBy: Array.isArray(data.readBy) ? data.readBy.map(String) : [],
          deletedForAll: Boolean(data.deletedForAll),
          replyToId: typeof data.replyToId === 'string' ? data.replyToId : undefined,
          replyToPreview: typeof data.replyToPreview === 'string' ? data.replyToPreview : undefined,
          fileName: typeof data.fileName === 'string' ? data.fileName : undefined,
        };
      });
      onChange(items);
    },
    (err) => onError?.(err)
  );
}

export interface SendMessageInput {
  chatId: string;
  senderId: string;
  text: string;
  type?: MessageType;
  storagePath?: string;
  fileName?: string;
  replyToId?: string;
  replyToPreview?: string;
}

export async function sendMessage(input: SendMessageInput): Promise<string> {
  const { db } = getFirebaseClients();
  const type = input.type || 'text';
  const cleanText = input.text.trim().slice(0, 4000);
  if (type === 'text' && !cleanText) {
    throw new Error('Message text cannot be empty.');
  }

  const msgRef = doc(collection(db, 'chats', input.chatId, 'messages'));
  const chatRef = doc(db, 'chats', input.chatId);
  const preview = formatMessagePreview(cleanText, type);

  const batch = writeBatch(db);
  batch.set(msgRef, {
    senderId: input.senderId,
    type,
    text: cleanText,
    storagePath: input.storagePath || null,
    fileName: input.fileName || null,
    replyToId: input.replyToId || null,
    replyToPreview: input.replyToPreview || null,
    sentAt: serverTimestamp(),
    deliveredTo: [input.senderId],
    readBy: [input.senderId],
    deletedForAll: false,
  });
  batch.update(chatRef, {
    lastMessagePreview: preview,
    lastMessageAt: serverTimestamp(),
  });
  await batch.commit();
  return msgRef.id;
}

export async function uploadChatMedia(
  chatId: string,
  file: File
): Promise<{ storagePath: string; downloadUrl: string; type: MessageType }> {
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('File must be smaller than 20 MB.');
  }
  const { storage } = getFirebaseClients();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_');
  const storagePath = `chats/${chatId}/${Date.now()}_${safeName}`;
  const mediaRef = ref(storage, storagePath);
  await uploadBytes(mediaRef, file, { contentType: file.type || 'application/octet-stream' });
  const downloadUrl = await getDownloadURL(mediaRef);
  const type: MessageType = file.type.startsWith('image/')
    ? 'image'
    : file.type.startsWith('video/')
      ? 'video'
      : 'file';
  return { storagePath, downloadUrl, type };
}

export async function markMessageRead(chatId: string, msgId: string, uid: string): Promise<void> {
  const { db } = getFirebaseClients();
  await updateDoc(doc(db, 'chats', chatId, 'messages', msgId), {
    deliveredTo: arrayUnion(uid),
    readBy: arrayUnion(uid),
  });
}

export async function deleteMessageForAll(chatId: string, msgId: string): Promise<void> {
  const { db, storage } = getFirebaseClients();
  const msgRef = doc(db, 'chats', chatId, 'messages', msgId);
  const snap = await getDoc(msgRef);

  // Remove the underlying Storage object before nulling out the reference,
  // so deleted media doesn't linger as an orphan in Cloud Storage.
  const storagePath = snap.exists() ? (snap.get('storagePath') as string | null | undefined) : null;
  if (storagePath) {
    try {
      await deleteObject(ref(storage, storagePath));
    } catch (err) {
      // Ignore missing-object / permission errors here — Firestore metadata
      // still needs to be cleared even if Storage cleanup failed.
      // eslint-disable-next-line no-console
      console.warn('[chatwave] Storage cleanup failed for', storagePath, err);
    }
  }

  await updateDoc(msgRef, {
    deletedForAll: true,
    text: '',
    storagePath: null,
    fileName: null,
  });
}

export async function updateLastReadAt(chatId: string, uid: string): Promise<void> {
  const { db } = getFirebaseClients();
  await setDoc(
    doc(db, 'chats', chatId, 'members', uid),
    { lastReadAt: serverTimestamp() },
    { merge: true }
  );
}
