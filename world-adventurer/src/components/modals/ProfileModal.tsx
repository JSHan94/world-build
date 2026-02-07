'use client';

import { useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { motion } from 'framer-motion';
import { User, Settings, LogOut, X, Trophy, Swords, Zap, Brain, Clover, Check } from 'lucide-react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useGameData } from '@/contexts/GameDataContext';
import { updateUserName } from '@/lib/actions';
import { spring, stagger } from '@/config/animations';
import styles from './ProfileModal.module.css';

const ICON_STROKE_WIDTH = 1.5;

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * ProfileModal - Modal component for viewing and managing user profile
 * - Displays user avatar, name, and score
 * - Shows character stats (STR, AGI, INT, LUK)
 * - Provides settings for updating display name
 * - Allows user to logout
 */
export function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
  const { data: session } = useSession();
  const { user, userLoading, refreshUser } = useGameData();
  const prefersReducedMotion = useReducedMotion();

  // Settings modal state
  const [showSettings, setShowSettings] = useState(false);
  const [editName, setEditName] = useState('');
  const [saving, setSaving] = useState(false);

  const handleLogout = () => {
    signOut({ callbackUrl: '/login' });
  };

  const handleOpenSettings = () => {
    setEditName(user?.name || '');
    setShowSettings(true);
  };

  const handleSaveName = async () => {
    if (!user || !editName.trim()) return;
    setSaving(true);
    try {
      await updateUserName(user.id, editName.trim());
      await refreshUser();
      setShowSettings(false);
    } catch (err) {
      console.error('Failed to update name:', err);
    } finally {
      setSaving(false);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: stagger.normal,
        delayChildren: 0.2,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: { opacity: 1, y: 0 },
  };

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
          <h1 className={styles.title}>PROFILE</h1>
          <motion.button
            className={styles.closeButton}
            onClick={onClose}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
            transition={spring.stiff}
          >
            <X className={styles.closeIcon} strokeWidth={ICON_STROKE_WIDTH} />
          </motion.button>
        </div>

        {/* Content */}
        <div className={styles.content}>
          {/* Avatar Section */}
          <div className={styles.avatarSection}>
            <div className={styles.avatarFrame}>
              <User className={styles.avatarIcon} strokeWidth={ICON_STROKE_WIDTH} />
            </div>
            <span className={styles.userName}>
              {userLoading ? 'Loading...' : user?.name || session?.user?.username || 'Explorer'}
            </span>
          </div>

          {/* Score Card */}
          <motion.div
            className={styles.scoreCard}
            variants={prefersReducedMotion ? undefined : itemVariants}
            initial="hidden"
            animate="visible"
          >
            <Trophy className={styles.scoreIcon} strokeWidth={ICON_STROKE_WIDTH} />
            <div className={styles.scoreInfo}>
              <span className={styles.scoreValue}>{user?.score || 0}</span>
              <span className={styles.scoreLabel}>Score</span>
            </div>
          </motion.div>

          {/* Character Stats Section */}
          <motion.div
            className={styles.statsSection}
            variants={prefersReducedMotion ? undefined : containerVariants}
            initial="hidden"
            animate="visible"
          >
            <motion.div className={styles.statCard} variants={prefersReducedMotion ? undefined : itemVariants}>
              <Swords className={styles.statIcon} size={16} strokeWidth={ICON_STROKE_WIDTH} />
              <span className={styles.statValue}>{user?.stats?.str || 0}</span>
              <span className={styles.statLabel}>STR</span>
            </motion.div>
            <motion.div className={styles.statCard} variants={prefersReducedMotion ? undefined : itemVariants}>
              <Zap className={styles.statIcon} size={16} strokeWidth={ICON_STROKE_WIDTH} />
              <span className={styles.statValue}>{user?.stats?.agi || 0}</span>
              <span className={styles.statLabel}>AGI</span>
            </motion.div>
            <motion.div className={styles.statCard} variants={prefersReducedMotion ? undefined : itemVariants}>
              <Brain className={styles.statIcon} size={16} strokeWidth={ICON_STROKE_WIDTH} />
              <span className={styles.statValue}>{user?.stats?.int || 0}</span>
              <span className={styles.statLabel}>INT</span>
            </motion.div>
            <motion.div className={styles.statCard} variants={prefersReducedMotion ? undefined : itemVariants}>
              <Clover className={styles.statIcon} size={16} strokeWidth={ICON_STROKE_WIDTH} />
              <span className={styles.statValue}>{user?.stats?.luk || 0}</span>
              <span className={styles.statLabel}>LUK</span>
            </motion.div>
          </motion.div>

          {/* Menu Section */}
          <div className={styles.menuSection}>
            <motion.div
              className={styles.menuItem}
              onClick={handleOpenSettings}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              transition={spring.stiff}
            >
              <Settings className={styles.menuIcon} strokeWidth={ICON_STROKE_WIDTH} />
              <span className={styles.menuText}>Settings</span>
            </motion.div>
            <motion.button
              className={styles.menuItem}
              onClick={handleLogout}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              transition={spring.stiff}
            >
              <LogOut className={styles.menuIcon} strokeWidth={ICON_STROKE_WIDTH} />
              <span className={styles.menuText}>Logout</span>
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* Settings Modal */}
      {showSettings && (
        <>
          <motion.div
            className={styles.settingsBackdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={() => setShowSettings(false)}
          />
          <motion.div
            className={styles.settingsModal}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <div className={styles.settingsHeader}>
              <h2 className={styles.settingsTitle}>Settings</h2>
              <motion.button
                className={styles.closeButton}
                onClick={() => setShowSettings(false)}
                whileTap={{ scale: 0.9 }}
              >
                <X className={styles.closeIcon} strokeWidth={ICON_STROKE_WIDTH} />
              </motion.button>
            </div>
            <div className={styles.settingsContent}>
              <label className={styles.fieldLabel}>Display Name</label>
              <input
                className={styles.fieldInput}
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Enter display name"
                maxLength={20}
              />
              <motion.button
                className={styles.saveButton}
                onClick={handleSaveName}
                disabled={saving || !editName.trim()}
                whileTap={{ scale: 0.97 }}
              >
                <Check size={16} strokeWidth={ICON_STROKE_WIDTH} />
                <span>{saving ? 'Saving...' : 'Save'}</span>
              </motion.button>
            </div>
          </motion.div>
        </>
      )}
    </div>
  );
}
