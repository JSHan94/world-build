'use client';

import styles from './ThoughtBubble.module.css';

interface ThoughtBubbleProps {
  text: string;
}

export function ThoughtBubble({ text }: ThoughtBubbleProps) {
  return (
    <div className={styles.bubble}>
      <span className={styles.text}>{text}</span>
      <div className={styles.tail} />
    </div>
  );
}
