/**
 * World App Integration Module
 *
 * This module contains all World App / Worldcoin related functionality:
 * - Authentication (wallet auth, SIWE verification)
 * - Providers (MiniKit)
 *
 * All World App related code should be added to this module.
 *
 * @see https://docs.world.org/mini-apps
 *
 * Documentation Reference:
 * - MiniKit: https://docs.world.org/mini-apps/quick-start/installing-minikit
 * - Wallet Auth: https://docs.world.org/mini-apps/commands/wallet-auth
 */

// Authentication exports
export {
  handlers,
  signIn,
  signOut,
  auth,
  walletAuth,
  hashNonce,
  getNewNonces,
} from './auth';

// Provider exports
export { MiniKitProvider } from './providers';

// Verification exports
export { verifyWithWorldID } from './verify';
