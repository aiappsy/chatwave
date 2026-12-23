'use client';

import React, { useState } from 'react';
import { Loader2, AtSign } from 'lucide-react';
import {
  claimUsernameAndCreateProfile,
  normalizeUsername,
  type AuthUser,
  type UserProfile,
} from '@chatwave/firebase';

interface OnboardingFormProps {
  user: AuthUser;
  onComplete: (profile: UserProfile) => void;
}

export default function OnboardingForm({ user, onComplete }: OnboardingFormProps) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState(user.displayName || '');
  const [about, setAbout] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const profile = await claimUsernameAndCreateProfile({
        uid: user.uid,
        username,
        displayName,
        about,
        photoUrl: user.photoURL || '',
      });
      onComplete(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-neutral-50">
      <div className="w-full max-w-md bg-white border border-neutral-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div>
          <h1 className="text-lg font-semibold text-neutral-900">Claim your @username</h1>
          <p className="text-xs text-neutral-500 mt-1">
            People find and start chats with you using your unique handle.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div>
            <label htmlFor="onb-username" className="block text-xs font-medium text-neutral-700 mb-1">
              Username
            </label>
            <div className="relative">
              <AtSign className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="onb-username"
                required
                value={username}
                onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                placeholder="your_handle"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-200 focus:outline-none focus:border-neutral-500"
              />
            </div>
            <p className="text-[11px] text-neutral-400 mt-1">
              3–24 characters: lowercase letters, numbers, underscores.
            </p>
          </div>

          <div>
            <label htmlFor="onb-name" className="block text-xs font-medium text-neutral-700 mb-1">
              Display name
            </label>
            <input
              id="onb-name"
              required
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
              className="w-full px-3 py-2 rounded-xl border border-neutral-200 focus:outline-none focus:border-neutral-500"
            />
          </div>

          <div>
            <label htmlFor="onb-about" className="block text-xs font-medium text-neutral-700 mb-1">
              About (optional)
            </label>
            <input
              id="onb-about"
              maxLength={160}
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              placeholder="Hey there, I am using ChatWave."
              className="w-full px-3 py-2 rounded-xl border border-neutral-200 focus:outline-none focus:border-neutral-500"
            />
          </div>

          {error && (
            <div role="alert" className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white font-medium flex items-center justify-center gap-2 transition"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save &amp; continue
          </button>
        </form>
      </div>
    </main>
  );
}
