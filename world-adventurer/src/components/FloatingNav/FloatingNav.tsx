'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Compass,
  ScrollText,
  ShoppingBag,
  User,
  Menu,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { spring } from '@/config/animations';
import styles from './FloatingNav.module.css';

interface NavItem {
  id: string;
  icon: LucideIcon;
  label: string;
}

const navItems: NavItem[] = [
  { id: 'explorer', icon: Compass, label: 'Explore' },
  { id: 'quests', icon: ScrollText, label: 'Quests' },
  { id: 'shop', icon: ShoppingBag, label: 'Shop' },
  { id: 'profile', icon: User, label: 'Profile' },
];

const ICON_STROKE_WIDTH = 2;

interface FloatingNavProps {
  isOpen: boolean;
  onToggle: () => void;
  onNavigate: (itemId: string) => void;
  currentPath?: string;
}

/**
 * FloatingNav (FAB Menu) - Circular floating action button menu
 * - 56px trigger button in bottom-right corner
 * - Expands upward with 5 navigation items (48px buttons, 80px spacing)
 * - Staggered animation with tooltips on hover
 */
export function FloatingNav({ isOpen, onToggle, onNavigate, currentPath = 'explorer' }: FloatingNavProps) {
  const prefersReducedMotion = useReducedMotion();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  return (
    <div className={styles.container}>
      {/* Navigation Items - Expand Upward */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className={styles.menuItems}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {navItems.map((item, index) => {
              const isActive = currentPath === item.id;
              const Icon = item.icon;
              const reverseIndex = navItems.length - 1 - index;

              return (
                <motion.div
                  key={item.id}
                  className={styles.menuItemWrapper}
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : {
                          ...spring.bouncy,
                          delay: reverseIndex * 0.05,
                        }
                  }
                  style={{
                    bottom: `calc(${index + 1} * var(--fab-item-spacing, 80px))`,
                  }}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                >
                  <button
                    className={`${styles.menuItem} ${isActive ? styles.menuItemActive : ''}`}
                    onClick={() => {
                      onNavigate(item.id);
                      onToggle();
                    }}
                  >
                    <Icon size={24} strokeWidth={ICON_STROKE_WIDTH} />
                  </button>

                  {/* Tooltip */}
                  <AnimatePresence>
                    {hoveredIndex === index && (
                      <motion.div
                        className={styles.tooltip}
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 10 }}
                        transition={{ duration: 0.15 }}
                      >
                        {item.label}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* FAB Trigger Button */}
      <motion.button
        className={`${styles.fabButton} ${isOpen ? styles.fabButtonOpen : ''}`}
        onClick={onToggle}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
        transition={spring.stiff}
        aria-label={isOpen ? 'Close navigation' : 'Open navigation'}
      >
        <motion.div
          animate={{ rotate: isOpen ? 90 : 0 }}
          transition={spring.bouncy}
        >
          {isOpen ? (
            <X size={28} strokeWidth={ICON_STROKE_WIDTH} />
          ) : (
            <Menu size={28} strokeWidth={ICON_STROKE_WIDTH} />
          )}
        </motion.div>
      </motion.button>
    </div>
  );
}
