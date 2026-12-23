'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Loader2,
  MessageSquare,
  Moon,
  Paperclip,
  Phone,
  Plus,
  Reply,
  Search,
  Send,
  Sun,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  createCallRecord,
  createGroupChat,
  createTextStory,
  deleteMessageForAll,
  findUserByUsername,
  getOrCreateDmChat,
  getUserProfile,
  markMessageRead,
  markStoryViewed,
  normalizeUsername,
  sendMessage,
  setTypingIndicator,
  startPresenceTracking,
  subscribeActiveStories,
  subscribeChatMessages,
  subscribeTypingIndicators,
  subscribeUserChats,
  subscribeUserPresence,
  updateLastReadAt,
  uploadChatMedia,
  type ChatSummary,
  type ExtendedMessage,
  type PresenceState,
  type StoryRecord,
  type UserProfile,
} from '@chatwave/firebase';
import ProfilePanel from '@/features/profile/components/ProfilePanel';

interface ChatWorkspaceProps {
  profile: UserProfile;
  onProfileUpdated: (next: UserProfile) => void;
}

export default function ChatWorkspace({ profile, onProfileUpdated }: ChatWorkspaceProps) {
  const [dark, setDark] = useState(false);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ExtendedMessage[]>([]);
  const [profilesCache, setProfilesCache] = useState<Record<string, UserProfile>>({
    [profile.uid]: profile,
  });
  const [peerPresence, setPeerPresence] = useState<PresenceState | null>(null);
  const [typingUids, setTypingUids] = useState<string[]>([]);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [replyTarget, setReplyTarget] = useState<ExtendedMessage | null>(null);
  const [inChatSearch, setInChatSearch] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(false);

  const [showProfile, setShowProfile] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userSearchError, setUserSearchError] = useState('');
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [groupHandles, setGroupHandles] = useState('');
  const [groupError, setGroupError] = useState('');

  const [stories, setStories] = useState<StoryRecord[]>([]);
  const [storyDraft, setStoryDraft] = useState('');
  const [activeStory, setActiveStory] = useState<StoryRecord | null>(null);
  const [callBanner, setCallBanner] = useState('');
  const [chatError, setChatError] = useState('');

  const endRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  useEffect(() => {
    return startPresenceTracking(profile.uid);
  }, [profile.uid]);

  useEffect(() => {
    return subscribeUserChats(
      profile.uid,
      (list) => setChats(list),
      (err) => setChatError(err.message)
    );
  }, [profile.uid]);

  useEffect(() => {
    return subscribeActiveStories((items) => setStories(items));
  }, []);

  // Load peer profiles lazily for display names
  useEffect(() => {
    const missing = new Set<string>();
    for (const c of chats) {
      for (const uid of c.memberIds) {
        if (!profilesCache[uid]) missing.add(uid);
      }
    }
    if (missing.size === 0) return;
    let cancelled = false;
    Promise.all(Array.from(missing).map((uid) => getUserProfile(uid).then((p) => [uid, p] as const)))
      .then((entries) => {
        if (cancelled) return;
        setProfilesCache((prev) => {
          const next = { ...prev };
          for (const [uid, p] of entries) {
            if (p) next[uid] = p;
          }
          return next;
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [chats, profilesCache]);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) || null,
    [chats, activeChatId]
  );

  const activePeerUid = useMemo(() => {
    if (!activeChat || activeChat.type !== 'dm') return null;
    return activeChat.memberIds.find((id) => id !== profile.uid) || null;
  }, [activeChat, profile.uid]);

  useEffect(() => {
    if (!activeChatId) {
      setMessages([]);
      setTypingUids([]);
      return;
    }
    updateLastReadAt(activeChatId, profile.uid).catch(() => {});
    const unsubMsgs = subscribeChatMessages(
      activeChatId,
      (items) => {
        setMessages(items);
        for (const m of items) {
          if (m.senderId !== profile.uid && !m.readBy.includes(profile.uid) && !m.deletedForAll) {
            markMessageRead(activeChatId, m.id, profile.uid).catch(() => {});
          }
        }
      },
      (err) => setChatError(err.message)
    );
    const unsubTyping = subscribeTypingIndicators(activeChatId, profile.uid, setTypingUids);
    return () => {
      unsubMsgs();
      unsubTyping();
      setTypingIndicator(activeChatId, profile.uid, false);
    };
  }, [activeChatId, profile.uid]);

  useEffect(() => {
    if (!activePeerUid) {
      setPeerPresence(null);
      return;
    }
    return subscribeUserPresence(activePeerUid, setPeerPresence);
  }, [activePeerUid]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeChatId]);

  function getChatLabel(chat: ChatSummary): string {
    if (chat.type === 'group') return chat.title || 'Group chat';
    const otherUid = chat.memberIds.find((id) => id !== profile.uid);
    const other = otherUid ? profilesCache[otherUid] : null;
    return other?.displayName || (other ? `@${other.username}` : 'Direct message');
  }

  async function handleStartDmByHandle(e: React.FormEvent) {
    e.preventDefault();
    setUserSearchError('');
    const handle = normalizeUsername(userSearch);
    if (!handle) return;
    try {
      const target = await findUserByUsername(handle);
      if (!target) {
        setUserSearchError(`No user found for @${handle}.`);
        return;
      }
      if (target.uid === profile.uid) {
        setUserSearchError('Enter another user handle to start a chat.');
        return;
      }
      setProfilesCache((prev) => ({ ...prev, [target.uid]: target }));
      const chatId = await getOrCreateDmChat(profile.uid, target.uid);
      setActiveChatId(chatId);
      setUserSearch('');
    } catch (err) {
      setUserSearchError(err instanceof Error ? err.message : 'Failed to start chat.');
    }
  }

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    setGroupError('');
    const handles = groupHandles
      .split(/[,\s]+/)
      .map(normalizeUsername)
      .filter(Boolean);
    try {
      const resolved = await Promise.all(handles.map((h) => findUserByUsername(h)));
      const foundUids = resolved.filter((u): u is UserProfile => Boolean(u)).map((u) => u.uid);
      if (foundUids.length === 0) {
        setGroupError('No valid @usernames found.');
        return;
      }
      const chatId = await createGroupChat(profile.uid, groupTitle, foundUids);
      setActiveChatId(chatId);
      setGroupTitle('');
      setGroupHandles('');
      setShowNewGroup(false);
    } catch (err) {
      setGroupError(err instanceof Error ? err.message : 'Could not create group.');
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activeChatId || !draft.trim() || sending) return;
    const text = draft.trim();
    setDraft('');
    setSending(true);
    setChatError('');
    setTypingIndicator(activeChatId, profile.uid, false);
    try {
      await sendMessage({
        chatId: activeChatId,
        senderId: profile.uid,
        text,
        replyToId: replyTarget?.id,
        replyToPreview: replyTarget?.text?.slice(0, 80),
      });
      setReplyTarget(null);
    } catch (err) {
      setDraft(text);
      setChatError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !activeChatId) return;
    setUploading(true);
    setChatError('');
    try {
      const media = await uploadChatMedia(activeChatId, file);
      await sendMessage({
        chatId: activeChatId,
        senderId: profile.uid,
        text: media.downloadUrl,
        type: media.type,
        storagePath: media.storagePath,
        fileName: file.name,
      });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Media upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handlePostStory(e: React.FormEvent) {
    e.preventDefault();
    if (!storyDraft.trim()) return;
    try {
      await createTextStory(profile.uid, storyDraft);
      setStoryDraft('');
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Could not post story.');
    }
  }

  async function handleStartCall(kind: 'audio' | 'video') {
    if (!activePeerUid) {
      setCallBanner('Group calls use LiveKit SFU in Phase 3 deployment.');
      return;
    }
    try {
      const callId = await createCallRecord(profile.uid, activePeerUid, kind);
      setCallBanner(
        `${kind === 'video' ? 'Video' : 'Audio'} call record created (${callId.slice(0, 8)}). Configure TURN credentials to enable peer-to-peer media.`
      );
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Could not start call.');
    }
  }

  function handleDraftChange(val: string) {
    setDraft(val);
    if (!activeChatId) return;
    setTypingIndicator(activeChatId, profile.uid, Boolean(val.trim()));
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      setTypingIndicator(activeChatId, profile.uid, false);
    }, 3000);
  }

  const visibleMessages = useMemo(() => {
    const q = inChatSearch.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((m) => !m.deletedForAll && m.text.toLowerCase().includes(q));
  }, [messages, inChatSearch]);

  return (
    <div className="h-screen flex bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-80 shrink-0 border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-col">
        <div className="p-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowProfile(true)}
            className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-80 transition"
          >
            <div className="w-8 h-8 rounded-full bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 flex items-center justify-center text-xs font-semibold shrink-0">
              {profile.displayName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{profile.displayName}</div>
              <div className="text-[11px] font-mono text-neutral-500 truncate">@{profile.username}</div>
            </div>
          </button>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowNewGroup(true)}
              aria-label="New group"
              title="New group"
              className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <Users className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label="Toggle dark mode"
              title="Toggle dark mode"
              className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* 24h Stories bar */}
        <div className="px-3.5 py-2.5 border-b border-neutral-200 dark:border-neutral-800 space-y-2">
          <form onSubmit={handlePostStory} className="flex gap-1.5">
            <input
              value={storyDraft}
              onChange={(e) => setStoryDraft(e.target.value)}
              placeholder="Post 24h status..."
              aria-label="Post 24 hour story"
              maxLength={280}
              className="flex-1 px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-xs focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Publish story"
              className="p-1.5 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </form>
          {stories.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {stories.map((st) => {
                const author = profilesCache[st.authorId];
                const seen = st.viewedBy.includes(profile.uid);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setActiveStory(st);
                      if (!seen) markStoryViewed(st.id, profile.uid).catch(() => {});
                    }}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 border ${
                      seen
                        ? 'border-neutral-200 dark:border-neutral-700 text-neutral-500'
                        : 'border-emerald-500 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40'
                    }`}
                  >
                    @{author?.username || st.authorId.slice(0, 5)}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Start DM by username */}
        <form onSubmit={handleStartDmByHandle} className="p-3 border-b border-neutral-200 dark:border-neutral-800 space-y-1">
          <div className="flex gap-1.5">
            <input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Start chat with @username"
              aria-label="Start chat with username"
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-transparent text-xs focus:outline-none"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium"
            >
              Chat
            </button>
          </div>
          {userSearchError && <div className="text-[11px] text-red-500">{userSearchError}</div>}
        </form>

        {/* Live chat list */}
        <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800/70">
          {chats.length === 0 ? (
            <div className="p-6 text-center text-xs text-neutral-400">
              No chats yet. Enter a friend&apos;s <span className="font-mono">@username</span> above or create a group.
            </div>
          ) : (
            chats.map((chat) => {
              const selected = chat.id === activeChatId;
              return (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => setActiveChatId(chat.id)}
                  className={`w-full px-3.5 py-3 text-left transition ${
                    selected
                      ? 'bg-neutral-100 dark:bg-neutral-800'
                      : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium truncate">{getChatLabel(chat)}</span>
                    {chat.type === 'group' && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-200/70 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300 shrink-0">
                        Group
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-neutral-500 truncate mt-0.5">
                    {chat.lastMessagePreview || 'No messages yet'}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main conversation pane */}
      <main className="flex-1 flex flex-col min-w-0">
        {!activeChat ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-neutral-500 space-y-2">
            <MessageSquare className="w-8 h-8 opacity-40" />
            <div className="font-semibold text-sm text-neutral-800 dark:text-neutral-200">
              Welcome to ChatWave
            </div>
            <p className="text-xs max-w-sm">
              Select a conversation on the left, start a 1:1 DM by <span className="font-mono">@username</span>, or create a group chat.
            </p>
          </div>
        ) : (
          <>
            {/* Header */}
            <header className="h-14 px-4 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="font-semibold text-sm truncate flex items-center gap-2">
                  {getChatLabel(activeChat)}
                  {peerPresence?.state === 'online' && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500" title="Online" />
                  )}
                </div>
                <div className="text-[11px] text-neutral-500 truncate">
                  {typingUids.length > 0
                    ? 'Typing...'
                    : activeChat.type === 'group'
                      ? `${activeChat.memberIds.length} members`
                      : peerPresence?.state === 'online'
                        ? 'Online'
                        : 'Offline'}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleStartCall('audio')}
                  aria-label="Start audio call"
                  className="p-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <Phone className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStartCall('video')}
                  aria-label="Start video call"
                  className="p-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <Video className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowSearchBar((s) => !s)}
                  aria-label="Search messages in chat"
                  className="p-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>
            </header>

            {showSearchBar && (
              <div className="px-4 py-2 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-neutral-400" />
                <input
                  value={inChatSearch}
                  onChange={(e) => setInChatSearch(e.target.value)}
                  placeholder="Search messages in this chat..."
                  aria-label="In-chat search query"
                  className="flex-1 bg-transparent text-xs focus:outline-none"
                />
                {inChatSearch && (
                  <button type="button" onClick={() => setInChatSearch('')} aria-label="Clear search">
                    <X className="w-3.5 h-3.5 text-neutral-400" />
                  </button>
                )}
              </div>
            )}

            {callBanner && (
              <div className="px-4 py-2 bg-blue-50 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-900 text-xs text-blue-800 dark:text-blue-200 flex items-center justify-between gap-2">
                <span>{callBanner}</span>
                <button type="button" onClick={() => setCallBanner('')} aria-label="Dismiss call notice">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {chatError && (
              <div role="alert" className="px-4 py-2 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
                <span>{chatError}</span>
                <button type="button" onClick={() => setChatError('')} aria-label="Dismiss error">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Message list */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {visibleMessages.map((msg) => {
                if (msg.type === 'system') {
                  return (
                    <div key={msg.id} className="text-center text-[11px] text-neutral-400 py-1">
                      {msg.text}
                    </div>
                  );
                }
                const mine = msg.senderId === profile.uid;
                const readByOther = msg.readBy.some((id) => id !== profile.uid);
                return (
                  <div key={msg.id} className={`flex ${mine ? 'justify-end' : 'justify-start'} group`}>
                    <div
                      className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm space-y-1 shadow-xs ${
                        mine
                          ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                          : 'bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700'
                      }`}
                    >
                      {!mine && activeChat.type === 'group' && (
                        <div className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                          @{profilesCache[msg.senderId]?.username || msg.senderId.slice(0, 6)}
                        </div>
                      )}
                      {msg.replyToPreview && !msg.deletedForAll && (
                        <div className="text-[11px] opacity-75 border-l-2 border-current pl-2 truncate">
                          {msg.replyToPreview}
                        </div>
                      )}
                      {msg.deletedForAll ? (
                        <span className="italic opacity-60 text-xs">Message deleted</span>
                      ) : msg.type === 'image' ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={msg.text} alt={msg.fileName || 'Shared image'} className="rounded-lg max-h-64 object-cover" />
                      ) : msg.type === 'video' ? (
                        <video src={msg.text} controls className="rounded-lg max-h-64" />
                      ) : msg.type === 'file' ? (
                        <a href={msg.text} target="_blank" rel="noreferrer" className="underline text-xs">
                          {msg.fileName || 'Download file'}
                        </a>
                      ) : (
                        <div className="whitespace-pre-wrap break-words">{msg.text}</div>
                      )}
                      <div className="flex items-center justify-end gap-1.5 text-[10px] opacity-65">
                        {!msg.deletedForAll && (
                          <button
                            type="button"
                            onClick={() => setReplyTarget(msg)}
                            aria-label="Reply to message"
                            className="opacity-0 group-hover:opacity-100 transition"
                          >
                            <Reply className="w-3 h-3" />
                          </button>
                        )}
                        {mine && !msg.deletedForAll && (
                          <button
                            type="button"
                            onClick={() => deleteMessageForAll(activeChat.id, msg.id).catch(() => {})}
                            aria-label="Delete message for everyone"
                            className="opacity-0 group-hover:opacity-100 transition"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                        {mine &&
                          (readByOther ? (
                            <CheckCheck className="w-3.5 h-3.5 text-blue-400" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          ))}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>

            {/* Composer */}
            <div className="p-3 border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-2 shrink-0">
              {replyTarget && (
                <div className="px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-xs flex items-center justify-between gap-2">
                  <span className="truncate">Replying to: {replyTarget.text}</span>
                  <button type="button" onClick={() => setReplyTarget(null)} aria-label="Cancel reply">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <form onSubmit={handleSend} className="flex items-center gap-2">
                <label className="p-2 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer shrink-0">
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Paperclip className="w-4 h-4" />}
                  <input type="file" onChange={handleFileUpload} className="hidden" />
                </label>
                <input
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  placeholder="Write a message..."
                  aria-label="Message input"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-transparent text-sm focus:outline-none focus:border-neutral-500"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  aria-label="Send message"
                  className="px-3.5 py-2 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 disabled:opacity-40 flex items-center gap-1.5"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </form>
            </div>
          </>
        )}
      </main>

      {/* Profile Modal */}
      {showProfile && (
        <div role="dialog" aria-modal="true" aria-label="Profile Settings" className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md space-y-2">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowProfile(false)}
                aria-label="Close Profile"
                className="p-1.5 rounded-full bg-white text-neutral-700 shadow"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ProfilePanel profile={profile} onUpdated={onProfileUpdated} />
          </div>
        </div>
      )}

      {/* New Group Modal */}
      {showNewGroup && (
        <div role="dialog" aria-modal="true" aria-label="Create Group Chat" className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleCreateGroup} className="w-full max-w-sm bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-2xl p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-sm">New Group Chat</h2>
              <button type="button" onClick={() => setShowNewGroup(false)} aria-label="Close New Group">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              required
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              placeholder="Group name"
              className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-transparent"
            />
            <input
              required
              value={groupHandles}
              onChange={(e) => setGroupHandles(e.target.value)}
              placeholder="@alice, @bob"
              className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-transparent"
            />
            {groupError && <div className="text-red-500">{groupError}</div>}
            <button type="submit" className="w-full py-2 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 font-medium">
              Create group
            </button>
          </form>
        </div>
      )}

      {/* Story Viewer Modal */}
      {activeStory && (
        <div role="dialog" aria-modal="true" aria-label="Story Viewer" className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-sm bg-neutral-900 text-white rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between text-xs text-neutral-300">
              <span>@{profilesCache[activeStory.authorId]?.username || activeStory.authorId.slice(0, 6)}</span>
              <button type="button" onClick={() => setActiveStory(null)} aria-label="Close Story">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-base leading-relaxed">{activeStory.text}</p>
            <div className="text-[11px] text-neutral-400">
              Viewed by {activeStory.viewedBy.length}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
