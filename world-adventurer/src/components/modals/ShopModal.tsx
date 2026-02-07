'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { ShopItemCard } from '@/components/ShopItemCard';
import { ShoppingBag, X, Trophy } from 'lucide-react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useGameData } from '@/contexts/GameDataContext';
import { getShopItems, getUserInventory } from '@/lib/actions';
import { spring } from '@/config/animations';
import type { ShopItem, InventoryItem } from '@/types/shop';
import styles from './ShopModal.module.css';

const ICON_STROKE_WIDTH = 1.5;

const CATEGORIES = ['all', 'weapon', 'armor', 'potion', 'accessory'];

interface ShopModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * ShopModal - Modal component for the in-game shop
 * - Displays shop items by category
 * - Allows buying and using items
 * - Shows owned inventory quantities
 */
export function ShopModal({ isOpen, onClose }: ShopModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const { user, refreshUser } = useGameData();

  const [items, setItems] = useState<ShopItem[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [shopItems, userInv] = await Promise.all([
        getShopItems(),
        user ? getUserInventory(user.id) : Promise.resolve([]),
      ]);
      setItems(shopItems as ShopItem[]);
      setInventory(userInv as InventoryItem[]);
    } catch (err) {
      console.error('Failed to load shop data:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, loadData]);

  const handleBuy = async (itemId: string) => {
    if (!user || actionLoading) return;
    setActionLoading(true);
    try {
      const res = await fetch('/api/shop/buy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, itemId }),
      });
      if (!res.ok) {
        const data = await res.json();
        console.error('Buy failed:', data.error);
        return;
      }
      await Promise.all([loadData(), refreshUser()]);
    } catch (err) {
      console.error('Buy error:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleUse = async (itemId: string) => {
    if (!user || actionLoading) return;
    setActionLoading(true);
    try {
      const res = await fetch('/api/shop/use', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, itemId }),
      });
      if (!res.ok) {
        const data = await res.json();
        console.error('Use failed:', data.error);
        return;
      }
      await Promise.all([loadData(), refreshUser()]);
    } catch (err) {
      console.error('Use error:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const filteredItems = activeCategory === 'all'
    ? items
    : items.filter((item) => item.category === activeCategory);

  const getOwnedQuantity = (itemId: string) => {
    const inv = inventory.find((i) => i.itemId === itemId);
    return inv?.quantity ?? 0;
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
          <h1 className={styles.title}>SHOP</h1>
          <div className={styles.headerRight}>
            {user && (
              <div className={styles.scoreDisplay}>
                <Trophy size={14} strokeWidth={ICON_STROKE_WIDTH} />
                <span className={styles.scoreText}>{user.score}</span>
              </div>
            )}
            <motion.button
              className={styles.closeButton}
              onClick={onClose}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
              transition={spring.stiff}
            >
              <X className={styles.closeIcon} strokeWidth={ICON_STROKE_WIDTH} />
            </motion.button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className={styles.tabs}>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`${styles.tab} ${activeCategory === cat ? styles.tabActive : styles.tabInactive}`}
              onClick={() => setActiveCategory(cat)}
            >
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className={styles.content}>
          {loading ? (
            <div className={styles.loading}>Loading...</div>
          ) : filteredItems.length === 0 ? (
            <div className={styles.emptyState}>
              <ShoppingBag size={48} strokeWidth={1} style={{ color: 'var(--text-gray)', opacity: 0.5 }} />
              <span className={styles.emptyText}>No items available</span>
            </div>
          ) : (
            <div className={styles.itemsGrid}>
              {filteredItems.map((item) => (
                <ShopItemCard
                  key={item.id}
                  id={item.id}
                  name={item.name}
                  stat={item.stat}
                  boostAmount={item.boostAmount}
                  price={item.price}
                  rarity={item.rarity}
                  ownedQuantity={getOwnedQuantity(item.id)}
                  userScore={user?.score ?? 0}
                  onBuy={handleBuy}
                  onUse={handleUse}
                  disabled={actionLoading}
                />
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
