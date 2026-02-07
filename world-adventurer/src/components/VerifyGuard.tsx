'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useGameData } from '@/contexts/GameDataContext';

const isDev = process.env.NODE_ENV === 'development';

export function VerifyGuard({ children }: { children: React.ReactNode }) {
  const { user, userLoading } = useGameData();
  const router = useRouter();

  useEffect(() => {
    if (isDev) return;
    if (userLoading) return;
    if (!user) {
      router.replace('/login');
    } else if (!user.verified) {
      router.replace('/verify');
    }
  }, [user, userLoading, router]);

  if (isDev) return <>{children}</>;
  if (userLoading) return null;
  if (!user) return null;
  if (!user.verified) return null;

  return <>{children}</>;
}
