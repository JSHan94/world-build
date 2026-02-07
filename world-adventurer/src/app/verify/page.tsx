'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { verifyWithWorldID } from '@/world-app/verify';
import { verifyUser, isUserVerified } from '@/lib/actions';
import styles from './page.module.css';

export default function VerifyPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function checkVerification() {
      if (!session?.user?.walletAddress) {
        setChecking(false);
        return;
      }
      const verified = await isUserVerified(session.user.walletAddress);
      if (verified) {
        router.replace('/explorer');
      } else {
        setChecking(false);
      }
    }
    checkVerification();
  }, [session?.user?.walletAddress, router]);

  if (checking) return null;

  const handleVerify = async () => {
    if (!session?.user?.walletAddress) return;

    setLoading(true);
    setError(null);

    try {
      const result = await verifyWithWorldID(session.user.walletAddress);
      await verifyUser(session.user.walletAddress, result.nullifier_hash);
      router.push('/explorer');
    } catch (err) {
      console.error('Verification failed:', err);
      setError(
        err instanceof Error ? err.message : 'Verification failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.topSection}>
        <div className={styles.iconContainer}>
          <ShieldCheck className={styles.icon} />
        </div>

        <div className={styles.titleSection}>
          <h1 className={styles.title}>Verify Your Identity</h1>
          <p className={styles.description}>
            Prove you are a real human using World ID to start your adventure.
          </p>
        </div>
      </div>

      <div className={styles.middleSection}>
        <button
          onClick={handleVerify}
          disabled={loading}
          className={styles.verifyButton}
        >
          <div className={styles.worldIdIcon}>
            <svg viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="white" strokeWidth="2" />
              <circle cx="12" cy="12" r="4" fill="white" />
            </svg>
          </div>
          <span className={styles.verifyButtonText}>
            {loading ? 'Verifying...' : 'Verify with World ID'}
          </span>
        </button>

        {error && <p className={styles.errorText}>{error}</p>}
      </div>

      <div className={styles.bottomSection}>
        <p className={styles.infoText}>
          World ID uses Orb verification to confirm you are a unique human.
        </p>
      </div>
    </div>
  );
}
