'use client';

import { GameDataProvider } from '@/contexts/GameDataContext';
import { VerifyGuard } from '@/components/VerifyGuard';

export default function GameLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <GameDataProvider>
      <VerifyGuard>
        {children}
      </VerifyGuard>
    </GameDataProvider>
  );
}
