'use client';

import React, { useState } from 'react';
import { Search, Loader2, MessageSquare } from 'lucide-react';
import { findUserByUsername, normalizeUsername, type UserProfile } from '@chatwave/firebase';

interface UsernameSearchProps {
  currentUid: string;
  onSelectUser?: (user: UserProfile) => void;
}

export default function UsernameSearch({ currentUid, onSelectUser }: UsernameSearchProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [result, setResult] = useState<UserProfile | null>(null);
  const [error, setError] = useState('');

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSearched(false);
    setResult(null);
    const cleaned = normalizeUsername(query);
    if (!cleaned) return;

    setLoading(true);
    try {
      const found = await findUserByUsername(cleaned);
      setResult(found);
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
      <div>
        <h2 className="font-semibold text-sm text-neutral-900">Find someone by @username</h2>
        <p className="text-xs text-neutral-500 mt-0.5">Exact handle match (ready for M2 1:1 chats).</p>
      </div>

      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search username"
            placeholder="@username"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-neutral-500"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5 shrink-0"
        >
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Search
        </button>
      </form>

      {error && <div role="alert" className="text-xs text-red-600">{error}</div>}

      {searched && !result && (
        <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/80 text-xs text-neutral-500">
          No user found with that exact username.
        </div>
      )}

      {result && (
        <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-semibold text-xs text-neutral-900 truncate">{result.displayName}</div>
            <div className="font-mono text-[11px] text-neutral-500 truncate">@{result.username}</div>
            {result.about && <div className="text-[11px] text-neutral-600 truncate mt-0.5">{result.about}</div>}
          </div>
          {result.uid !== currentUid && onSelectUser ? (
            <button
              type="button"
              onClick={() => onSelectUser(result)}
              className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium flex items-center gap-1.5 shrink-0"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Message
            </button>
          ) : (
            <span className="text-[11px] text-neutral-400 shrink-0">
              {result.uid === currentUid ? 'You' : 'Chat in M2'}
            </span>
          )}
        </div>
      )}
    </section>
  );
}
