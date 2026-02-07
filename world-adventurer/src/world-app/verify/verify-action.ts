'use client';

import {
  MiniKit,
  VerificationLevel,
  type VerifyCommandInput,
  type ISuccessResult,
} from '@worldcoin/minikit-js';

const ACTION_ID = process.env.NEXT_PUBLIC_WLD_ACTION!;

export async function verifyWithWorldID(signal?: string) {
  if (!MiniKit.isInstalled()) {
    throw new Error('MiniKit is not installed');
  }

  const verifyPayload: VerifyCommandInput = {
    action: ACTION_ID,
    signal,
    verification_level: VerificationLevel.Orb,
  };

  const { finalPayload } = await MiniKit.commandsAsync.verify(verifyPayload);

  if (finalPayload.status === 'error') {
    throw new Error(
      `Verification failed: ${(finalPayload as { error_code?: string }).error_code ?? 'unknown'}`
    );
  }

  const verifyResponse = await fetch('/api/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      payload: finalPayload as ISuccessResult,
      action: ACTION_ID,
      signal,
    }),
  });

  const verifyResponseJson = await verifyResponse.json();

  if (verifyResponseJson.status !== 200) {
    throw new Error('Backend verification failed');
  }

  return finalPayload as ISuccessResult;
}
