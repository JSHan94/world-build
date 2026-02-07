'use client';

import { MiniKitProvider as WorldMiniKitProvider } from '@worldcoin/minikit-js/minikit-provider';
import type { ReactNode } from 'react';

interface MiniKitProviderProps {
  children: ReactNode;
}

/**
 * MiniKit Provider wrapper for World App integration
 *
 * This provider enables MiniKit functionality throughout the app.
 * Must be wrapped around components that use World App features.
 *
 * @see https://docs.world.org/mini-apps/quick-start/installing-minikit
 */
export function MiniKitProvider({ children }: MiniKitProviderProps) {
  return <WorldMiniKitProvider>{children}</WorldMiniKitProvider>;
}
