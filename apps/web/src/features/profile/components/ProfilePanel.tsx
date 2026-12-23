'use client';

import React, { useState } from 'react';
import { Camera, Loader2, LogOut, CheckCircle2 } from 'lucide-react';
import {
  signOutUser,
  updateUserProfile,
  uploadAvatar,
  type UserProfile,
} from '@chatwave/firebase';

interface ProfilePanelProps {
  profile: UserProfile;
  onUpdated: (next: UserProfile) => void;
}

export default function ProfilePanel({ profile, onUpdated }: ProfilePanelProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [about, setAbout] = useState(profile.about);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    setError('');
    try {
      await updateUserProfile(profile.uid, { displayName, about });
      onUpdated({ ...profile, displayName: displayName.trim(), about: about.trim() });
      setNotice('Profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setNotice('');
    setError('');
    try {
      const url = await uploadAvatar(profile.uid, file);
      await updateUserProfile(profile.uid, { photoUrl: url });
      onUpdated({ ...profile, photoUrl: url });
      setNotice('Avatar updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Avatar upload failed.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-12 h-12 rounded-full bg-neutral-100 border border-neutral-200 overflow-hidden flex items-center justify-center shrink-0">
            {profile.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.photoUrl} alt={profile.displayName} className="w-full h-full object-cover" />
            ) : (
              <span className="text-sm font-semibold text-neutral-600">
                {profile.displayName.slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-sm text-neutral-900 truncate">{profile.displayName}</div>
            <div className="text-xs font-mono text-neutral-500 truncate">@{profile.username}</div>
          </div>
        </div>

        <label className="px-3 py-1.5 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-xs font-medium text-neutral-700 flex items-center gap-1.5 cursor-pointer shrink-0">
          {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
          Photo
          <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
        </label>
      </div>

      <form onSubmit={handleSave} className="space-y-3 text-xs">
        <div>
          <label htmlFor="prof-name" className="block font-medium text-neutral-700 mb-1">
            Display name
          </label>
          <input
            id="prof-name"
            required
            maxLength={60}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-neutral-200 focus:outline-none focus:border-neutral-500"
          />
        </div>
        <div>
          <label htmlFor="prof-about" className="block font-medium text-neutral-700 mb-1">
            About
          </label>
          <input
            id="prof-about"
            maxLength={160}
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-neutral-200 focus:outline-none focus:border-neutral-500"
          />
        </div>

        {notice && (
          <div className="flex items-center gap-1.5 text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {notice}
          </div>
        )}
        {error && <div role="alert" className="text-red-600">{error}</div>}

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => signOutUser()}
            className="px-3 py-2 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-700 font-medium flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white font-medium flex items-center gap-1.5"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save profile
          </button>
        </div>
      </form>
    </section>
  );
}
