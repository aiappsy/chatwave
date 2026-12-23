'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  getUserProfile,
  subscribeAuthState,
  type AuthUser,
  type UserProfile,
} from '@chatwave/firebase';
import AuthGate from '@/features/auth/components/AuthGate';
import OnboardingForm from '@/features/profile/components/OnboardingForm';
import ChatWorkspace from '@/features/chat/components/ChatWorkspace';

export default function HomePage() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  useEffect(() => {
    try {
      return subscribeAuthState(async (nextUser) => {
        setUser(nextUser);
        setAuthReady(true);
        if (!nextUser) {
          setProfile(null);
          return;
        }
        setProfileLoading(true);
        try {
          const existing = await getUserProfile(nextUser.uid);
          setProfile(existing);
        } finally {
          setProfileLoading(false);
        }
      });
    } catch {
      setAuthReady(true);
      return undefined;
    }
  }, []);

  if (!authReady || profileLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-neutral-50 text-neutral-500 gap-2 text-sm">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading ChatWave...
      </main>
    );
  }

  if (!user) return <AuthGate />;
  if (!profile) return <OnboardingForm user={user} onComplete={(p) => setProfile(p)} />;

  return <ChatWorkspace profile={profile} onProfileUpdated={(next) => setProfile(next)} />;
}
