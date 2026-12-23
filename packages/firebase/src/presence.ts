import { onDisconnect, onValue, ref, serverTimestamp, set } from 'firebase/database';
import { getFirebaseClients } from './index.js';

export interface PresenceState {
  state: 'online' | 'offline';
  lastSeen?: number;
}

export function startPresenceTracking(uid: string): () => void {
  const { rtdb } = getFirebaseClients();
  const statusRef = ref(rtdb, `status/${uid}`);
  const connectedRef = ref(rtdb, '.info/connected');

  const unsub = onValue(connectedRef, (snap) => {
    if (snap.val() !== true) return;
    onDisconnect(statusRef)
      .set({ state: 'offline', lastSeen: serverTimestamp() })
      .catch(() => {});
    set(statusRef, { state: 'online', lastSeen: serverTimestamp() }).catch(() => {});
  });

  return () => {
    unsub();
    set(statusRef, { state: 'offline', lastSeen: serverTimestamp() }).catch(() => {});
  };
}

export function subscribeUserPresence(
  uid: string,
  callback: (presence: PresenceState) => void
): () => void {
  const { rtdb } = getFirebaseClients();
  const statusRef = ref(rtdb, `status/${uid}`);
  return onValue(statusRef, (snap) => {
    const val = snap.val();
    callback({
      state: val?.state === 'online' ? 'online' : 'offline',
      lastSeen: typeof val?.lastSeen === 'number' ? val.lastSeen : undefined,
    });
  });
}

export function setTypingIndicator(chatId: string, uid: string, isTyping: boolean): void {
  const { rtdb } = getFirebaseClients();
  set(ref(rtdb, `typing/${chatId}/${uid}`), {
    isTyping,
    at: serverTimestamp(),
  }).catch(() => {});
}

export function subscribeTypingIndicators(
  chatId: string,
  currentUid: string,
  callback: (typingUids: string[]) => void
): () => void {
  const { rtdb } = getFirebaseClients();
  const typingRef = ref(rtdb, `typing/${chatId}`);
  return onValue(typingRef, (snap) => {
    const val = snap.val() as Record<string, { isTyping?: boolean; at?: number }> | null;
    if (!val) {
      callback([]);
      return;
    }
    const now = Date.now();
    const active = Object.entries(val)
      .filter(([uid, entry]) => uid !== currentUid && entry?.isTyping && (!entry.at || now - entry.at < 10_000))
      .map(([uid]) => uid);
    callback(active);
  });
}
