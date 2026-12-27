import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { ensureUserProfile, updateUserProfile } from '../lib/firestoreService';
import type { UserProfile, ExperienceLevel } from '../types/resume';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  signingIn: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: (updates: {
    displayName: string;
    targetRole: string;
    experienceLevel: ExperienceLevel;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const prof = await ensureUserProfile({
            uid: nextUser.uid,
            email: nextUser.email || '',
            displayName: nextUser.displayName || '',
            photoUrl: nextUser.photoURL || '',
          });
          setProfile(prof);
        } catch (err) {
          console.error('Could not sync user profile:', err);
          setProfile({
            uid: nextUser.uid,
            email: nextUser.email || '',
            displayName: nextUser.displayName || 'User',
            photoUrl: nextUser.photoURL || '',
            targetRole: '',
            experienceLevel: 'mid',
          });
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
  }, []);

  const refreshProfile = useCallback(
    async (updates: {
      displayName: string;
      targetRole: string;
      experienceLevel: ExperienceLevel;
    }) => {
      if (!user) return;
      await updateUserProfile(user.uid, updates);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: updates.displayName,
              targetRole: updates.targetRole,
              experienceLevel: updates.experienceLevel,
            }
          : null
      );
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{ user, profile, authReady, signingIn, signInWithGoogle, signOut, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
