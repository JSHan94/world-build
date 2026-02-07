'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { QuestCard } from '@/components/QuestCard';
import { ScrollText, X } from 'lucide-react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useGameData } from '@/contexts/GameDataContext';
import { assignQuestsToUser } from '@/lib/actions';
import { spring } from '@/config/animations';
import type { UserQuest } from '@/types/quest';
import styles from './QuestsModal.module.css';

const ICON_STROKE_WIDTH = 1.5;

type QuestTab = 'active' | 'completed';

interface QuestsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * QuestsModal - Modal component for viewing and claiming quests
 * - Displays active and completed quests
 * - Allows claiming quest rewards
 * - Shows quest progress and objectives
 */
export function QuestsModal({ isOpen, onClose }: QuestsModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const { user, refreshUser } = useGameData();

  const [quests, setQuests] = useState<UserQuest[]>([]);
  const [activeTab, setActiveTab] = useState<QuestTab>('active');
  const [loading, setLoading] = useState(true);
  const [claimLoading, setClaimLoading] = useState(false);

  const loadQuests = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      // Auto-assign all quests to user, then return their quest list
      const userQuests = await assignQuestsToUser(user.id);
      setQuests(userQuests as unknown as UserQuest[]);
    } catch (err) {
      console.error('Failed to load quests:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (isOpen) {
      loadQuests();
    }
  }, [isOpen, loadQuests]);

  const handleClaim = async (questId: string) => {
    if (!user || claimLoading) return;
    setClaimLoading(true);
    try {
      const res = await fetch('/api/quests/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, questId }),
      });
      if (!res.ok) {
        const data = await res.json();
        console.error('Claim failed:', data.error);
        return;
      }
      await Promise.all([loadQuests(), refreshUser()]);
    } catch (err) {
      console.error('Claim error:', err);
    } finally {
      setClaimLoading(false);
    }
  };

  const activeQuests = quests.filter((q) => !q.claimedAt);
  const completedQuests = quests.filter((q) => !!q.claimedAt);

  const displayedQuests = activeTab === 'active' ? activeQuests : completedQuests;

  if (!isOpen) return null;

  return (
    <div className={styles.container}>
      {/* Backdrop */}
      <motion.div
        className={styles.backdrop}
        initial={false}
        animate={{ opacity: 1 }}
        onClick={onClose}
      />

      {/* Modal */}
      <motion.div
        className={styles.modal}
        initial={false}
        animate={{ opacity: 1, scale: 1, y: 0 }}
      >
        {/* Header */}
        <div className={styles.header}>
          <h1 className={styles.title}>QUESTS</h1>
          <motion.button
            className={styles.closeButton}
            onClick={onClose}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
            transition={spring.stiff}
          >
            <X className={styles.closeIcon} strokeWidth={ICON_STROKE_WIDTH} />
          </motion.button>
        </div>

        {/* Tabs */}
        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${activeTab === 'active' ? styles.tabActive : styles.tabInactive}`}
            onClick={() => setActiveTab('active')}
          >
            Active ({activeQuests.length})
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'completed' ? styles.tabActive : styles.tabInactive}`}
            onClick={() => setActiveTab('completed')}
          >
            Completed ({completedQuests.length})
          </button>
        </div>

        {/* Content */}
        <div className={styles.content}>
          {loading ? (
            <div className={styles.loading}>Loading...</div>
          ) : displayedQuests.length === 0 ? (
            <div className={styles.emptyState}>
              <ScrollText size={48} strokeWidth={1} style={{ color: 'var(--text-gray)', opacity: 0.5 }} />
              <span className={styles.emptyText}>
                {activeTab === 'active' ? 'No active quests' : 'No completed quests'}
              </span>
            </div>
          ) : (
            <div className={styles.questList}>
              {displayedQuests.map((uq) => (
                <QuestCard
                  key={uq.id}
                  id={uq.id}
                  questId={uq.quest.id}
                  title={uq.quest.title}
                  description={uq.quest.description}
                  type={uq.quest.type}
                  objective={uq.quest.objective}
                  reward={uq.quest.reward}
                  progress={uq.progress}
                  completed={uq.completed}
                  claimedAt={uq.claimedAt}
                  onClaim={handleClaim}
                  disabled={claimLoading}
                />
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
