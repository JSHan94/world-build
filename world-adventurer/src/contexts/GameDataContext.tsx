'use client';

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import { useSession } from 'next-auth/react';
import { getOrCreateUser } from '@/lib/actions';
import type { UserWithStats } from '@/types/db';

interface GameData {
  // Data
  user: UserWithStats | null;

  // Loading states
  userLoading: boolean;

  // Refresh functions
  refreshUser: () => Promise<void>;
}

const GameDataContext = createContext<GameData | null>(null);

export function GameDataProvider({ children }: { children: ReactNode }) {
  const { data: session } = useSession();

  // Cached data
  const [user, setUser] = useState<UserWithStats | null>(null);

  // Loading states
  const [userLoading, setUserLoading] = useState(true);

  // Track if data has been loaded
  const [userLoaded, setUserLoaded] = useState(false);

  const refreshUser = useCallback(async () => {
    if (!session?.user?.walletAddress) {
      setUserLoading(false);
      setUserLoaded(true);
      return;
    }

    setUserLoading(true);
    try {
      const userData = await getOrCreateUser(
        session.user.walletAddress,
        session.user.username,
        session.user.profilePictureUrl
      );
      setUser(userData);
    } catch (error) {
      console.error('Failed to load user:', error);
    } finally {
      setUserLoading(false);
      setUserLoaded(true);
    }
  }, [session?.user?.walletAddress, session?.user?.username, session?.user?.profilePictureUrl]);

  // Auto-load data on mount (only once)
  useEffect(() => {
    if (!userLoaded && session?.user?.walletAddress) {
      refreshUser();
    } else if (!session?.user?.walletAddress) {
      setUserLoading(false);
    }
  }, [userLoaded, session?.user?.walletAddress, refreshUser]);

  return (
    <GameDataContext.Provider
      value={{
        user,
        userLoading: userLoading && !userLoaded,
        refreshUser,
      }}
    >
      {children}
    </GameDataContext.Provider>
  );
}

export function useGameData() {
  const context = useContext(GameDataContext);
  if (!context) {
    throw new Error('useGameData must be used within a GameDataProvider');
  }
  return context;
}
