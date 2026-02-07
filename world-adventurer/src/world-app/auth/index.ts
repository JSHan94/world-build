/**
 * World App Authentication Module
 *
 * This module provides wallet-based authentication for World App Mini Apps.
 * It uses SIWE (Sign-In With Ethereum) for secure authentication.
 *
 * @see https://docs.world.org/mini-apps/commands/wallet-auth
 */

// Re-export NextAuth configuration
export { handlers, signIn, signOut, auth } from './config';

// Re-export wallet authentication function for client-side use
export { walletAuth } from './wallet-auth';

// Re-export helper functions
export { hashNonce } from './client-helpers';
export { getNewNonces } from './server-helpers';
