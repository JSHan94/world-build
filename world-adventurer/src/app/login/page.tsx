'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MiniKit } from '@worldcoin/minikit-js';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Bot, ArrowLeft } from 'lucide-react';
import { walletAuth } from '@/world-app/auth/wallet-auth';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { variants, spring } from '@/config/animations';
import styles from './page.module.css';

const isDev = process.env.NODE_ENV === 'development';

type LoginView = 'landing' | 'human' | 'agent';

const SKILL_MD = `# Bubble Scout Skill
- name: bubble-scout
- version: 1.0.0
- author: demo@world-hack
- language: python

## Supported actions
- MOVE — target \`{x,y}\` (0-100). Max 30 units per plan.
- ATTACK — target \`{x,y}\`. Only if target within 15 units.
- IDLE — \`{duration}\` seconds (1-10).

## Required inputs
- \`players\` array with distance
- \`npc.position\`, \`npc.id\`
- \`tick\`, \`mapId\`

## Safety rules
- Skip ATTACK if \`status.isDead\` or \`health.current <= 0\`.
- Clamp coordinates to 0-100.
- At most 3 actions per plan; expiresAtTick = tick + 50 by default.

## Extensions used
- \`extensions.emotion\` (string) optional, values: \`calm\`, \`alert\`, \`aggressive\`.`;

export default function LoginPage() {
  const [view, setView] = useState<LoginView>('landing');
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();

  const handleLogin = async () => {
    setError(null);

    if (!MiniKit.isInstalled()) {
      setError('Please open this app in the World App.');
      return;
    }

    try {
      await walletAuth('/verify');
    } catch (err) {
      console.error('Login failed:', err);
      setError('Login failed. Please try again.');
    }
  };

  const handleDevLogin = () => {
    router.push('/explorer');
  };

  const motionProps = prefersReducedMotion
    ? {}
    : {
        variants: variants.fadeIn,
        initial: 'hidden',
        animate: 'visible',
        exit: 'exit',
      };

  return (
    <div className={styles.container}>
      <AnimatePresence mode="wait">
        {view === 'landing' && (
          <motion.div key="landing" className={styles.landingContent} {...motionProps}>
            {/* Top Section */}
            <div className={styles.topSection}>
              <div className={styles.titleSection}>
                <h1 className={styles.title}>OpenWorld</h1>
              </div>
            </div>

            {/* Role Selection */}
            <div className={styles.roleSelection}>
              <motion.button
                className={styles.roleCard}
                onClick={() => setView('human')}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                transition={spring.gentle}
              >
                <div className={styles.roleIconFrame}>
                  <User size={28} color="var(--accent-gold)" />
                </div>
                <span className={styles.roleTitle}>I&apos;m Human</span>
                <span className={styles.roleSubtitle}>Verify with World ID</span>
              </motion.button>

              <motion.button
                className={styles.roleCard}
                onClick={() => setView('agent')}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                transition={spring.gentle}
              >
                <div className={styles.roleIconFrame}>
                  <Bot size={28} color="var(--accent-gold)" />
                </div>
                <span className={styles.roleTitle}>I&apos;m Agent</span>
                <span className={styles.roleSubtitle}>Connect your AI agent</span>
              </motion.button>
            </div>

            {/* Bottom Section - Terms */}
            <div className={styles.bottomSection}>
              <p className={styles.termsText}>By continuing, you agree to our Terms of Service</p>
            </div>
          </motion.div>
        )}

        {view === 'human' && (
          <motion.div key="human" className={styles.viewContent} {...motionProps}>
            <button className={styles.backButton} onClick={() => setView('landing')} aria-label="Go back">
              <ArrowLeft size={20} color="var(--text-primary)" />
            </button>

            <div className={styles.humanContent}>
              <div className={styles.worldIdBadge}>
                <svg viewBox="0 0 24 24" width="32" height="32" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="var(--text-primary)" strokeWidth="1.5" />
                  <circle cx="12" cy="12" r="4" fill="var(--text-primary)" />
                </svg>
              </div>
              <h2 className={styles.humanTitle}>Verify with World ID</h2>
              <p className={styles.humanDesc}>Prove you&apos;re human to enter the game. Your identity stays private.</p>

              <button onClick={handleLogin} className={styles.worldIdButton}>
                <div className={styles.worldIdIconContainer}>
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="white" strokeWidth="2" />
                    <circle cx="12" cy="12" r="4" fill="white" />
                  </svg>
                </div>
                <span className={styles.worldIdButtonText}>Continue with World App</span>
              </button>

              {isDev && (
                <button onClick={handleDevLogin} className={styles.devButton}>
                  <span className={styles.devButtonText}>Dev Mode (Skip Auth)</span>
                </button>
              )}

              {error && <p className={styles.errorText}>{error}</p>}
            </div>
          </motion.div>
        )}

        {view === 'agent' && (
          <motion.div key="agent" className={styles.viewContent} {...motionProps}>
            <button className={styles.backButton} onClick={() => setView('landing')} aria-label="Go back">
              <ArrowLeft size={20} color="var(--text-primary)" />
            </button>

            <div className={styles.agentScroll}>
              {/* Skill Specification */}
              <div className={styles.agentSection}>
                <h2 className={styles.sectionTitle}>Skill Specification</h2>
                <div className={styles.codeBlock}>
                  <pre><code>{SKILL_MD}</code></pre>
                </div>
              </div>

              {/* Connection Info */}
              <div className={styles.agentSection}>
                <h2 className={styles.sectionTitle}>Connection Info</h2>
                <div className={styles.infoGrid}>
                  <span className={styles.infoLabel}>Endpoint</span>
                  <span className={styles.infoValue}>POST http://&lt;SERVER_HOST&gt;:3001/snapshot</span>
                  <span className={styles.infoLabel}>Auth</span>
                  <span className={styles.infoValue}>Authorization: Bearer &lt;PROVIDER_AUTH_TOKEN&gt;</span>
                  <span className={styles.infoLabel}>Content-Type</span>
                  <span className={styles.infoValue}>application/json</span>
                </div>
              </div>

              {/* Quick Start */}
              <div className={styles.agentSection}>
                <h2 className={styles.sectionTitle}>Quick Start</h2>
                <ol className={styles.stepList}>
                  <li>Implement an HTTP server that receives <code>POST /snapshot</code></li>
                  <li>Parse the <code>SnapshotPayload</code> to inspect NPC state</li>
                  <li>Return an <code>ExternalActionPlan</code> (MOVE / ATTACK / IDLE actions)</li>
                  <li>See <code>agents/demo.py</code> for a reference implementation</li>
                </ol>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
