'use client';

import { motion } from 'framer-motion';
import { Trophy, Swords, Zap, Brain, Clover, Package } from 'lucide-react';
import { spring } from '@/config/animations';
import styles from './ShopItemCard.module.css';

const ICON_STROKE_WIDTH = 1.5;

interface ShopItemCardProps {
  id: string;
  name: string;
  stat: string | null;
  boostAmount: number;
  price: number;
  rarity: string;
  ownedQuantity: number;
  userScore: number;
  onBuy: (itemId: string) => void;
  onUse: (itemId: string) => void;
  disabled?: boolean;
}

function getStatIcon(stat: string | null) {
  switch (stat) {
    case 'str': return <Swords className={styles.icon} strokeWidth={ICON_STROKE_WIDTH} />;
    case 'agi': return <Zap className={styles.icon} strokeWidth={ICON_STROKE_WIDTH} />;
    case 'int': return <Brain className={styles.icon} strokeWidth={ICON_STROKE_WIDTH} />;
    case 'luk': return <Clover className={styles.icon} strokeWidth={ICON_STROKE_WIDTH} />;
    default: return <Package className={styles.icon} strokeWidth={ICON_STROKE_WIDTH} />;
  }
}

function getRarityClass(rarity: string) {
  switch (rarity) {
    case 'rare': return styles.rarityRare;
    case 'epic': return styles.rarityEpic;
    case 'legendary': return styles.rarityLegendary;
    default: return styles.rarityCommon;
  }
}

function getRarityBadgeClass(rarity: string) {
  switch (rarity) {
    case 'rare': return styles.rarityBadgeRare;
    case 'epic': return styles.rarityBadgeEpic;
    case 'legendary': return styles.rarityBadgeLegendary;
    default: return styles.rarityBadgeCommon;
  }
}

export function ShopItemCard({
  id,
  name,
  stat,
  boostAmount,
  price,
  rarity,
  ownedQuantity,
  userScore,
  onBuy,
  onUse,
  disabled,
}: ShopItemCardProps) {
  const canAfford = userScore >= price;
  const hasItem = ownedQuantity > 0;

  return (
    <motion.div
      className={`${styles.card} ${getRarityClass(rarity)} ${hasItem ? styles.cardOwned : ''}`}
      whileTap={{ scale: 0.97 }}
      transition={spring.stiff}
    >
      {rarity !== 'common' && (
        <span className={`${styles.rarityBadge} ${getRarityBadgeClass(rarity)}`}>
          {rarity}
        </span>
      )}

      <div className={styles.iconWrapper}>
        {getStatIcon(stat)}
      </div>

      <span className={styles.name}>{name}</span>

      {stat && (
        <span className={styles.statBoost}>
          +{boostAmount} {stat.toUpperCase()}
        </span>
      )}

      {hasItem && (
        <span className={styles.quantityBadge}>Owned: {ownedQuantity}</span>
      )}

      {hasItem ? (
        <div className={styles.actions}>
          <button
            className={styles.useButton}
            onClick={() => onUse(id)}
            disabled={disabled}
          >
            <span className={styles.buttonText}>Use</span>
          </button>
          <button
            className={styles.buyButton}
            onClick={() => onBuy(id)}
            disabled={disabled || !canAfford}
          >
            <Trophy className={styles.buttonIcon} strokeWidth={ICON_STROKE_WIDTH} />
            <span className={styles.buttonText}>{price}</span>
          </button>
        </div>
      ) : (
        <button
          className={styles.buyButton}
          onClick={() => onBuy(id)}
          disabled={disabled || !canAfford}
        >
          <Trophy className={styles.buttonIcon} strokeWidth={ICON_STROKE_WIDTH} />
          <span className={styles.buttonText}>{price}</span>
        </button>
      )}
    </motion.div>
  );
}
