'use client';

import { useState } from 'react';
import { SpriteCharacter } from '@/components/SpriteCharacter';
import { ThoughtBubble } from '@/components/ThoughtBubble';
import { HeartHealth } from '@/components/HeartHealth';
import { CharacterTooltip } from '@/components/CharacterTooltip';
import { SPRITE_CONFIGS } from '@/config/sprites';
import type { InterpolatedCharacter, NPCDialoguePayload } from '@/types/multiplayer';
import type { SpriteConfig } from '@/types/sprite';
import styles from './OtherCharacters.module.css';

/** Fallback sprite config if spriteId not found */
const FALLBACK_SPRITE_ID = 'slime';

interface OtherCharactersProps {
  characters: InterpolatedCharacter[];
  npcDialogues?: Map<string, NPCDialoguePayload>;
  /** Currently selected character ID */
  selectedId?: string | null;
  /** Called when any character is clicked (parent handles select vs interact) */
  onCharacterClick?: (characterId: string) => void;
}

export function OtherCharacters({
  characters,
  npcDialogues,
  selectedId,
  onCharacterClick,
}: OtherCharactersProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (characters.length === 0) return null;

  return (
    <>
      {characters
        .filter((char) => !char.isDead) // Filter out dead characters
        .map((char) => {
        const spriteConfig: SpriteConfig =
          SPRITE_CONFIGS[char.spriteId] ?? SPRITE_CONFIGS[FALLBACK_SPRITE_ID];

        if (!spriteConfig) return null;

        const dialogue = char.isNPC ? npcDialogues?.get(char.id) : undefined;
        const isHovered = hoveredId === char.id;
        const isSelected = selectedId === char.id;
        const showInfo = isHovered || isSelected;

        return (
          <div
            key={char.id}
            className={`${styles.otherCharacter} ${styles.interactive} ${isSelected ? styles.selected : ''}`}
            style={{
              left: `${char.position.x}%`,
              top: `${char.position.y}%`,
            }}
            onClick={
              onCharacterClick
                ? (e) => {
                    e.stopPropagation();
                    onCharacterClick(char.id);
                  }
                : undefined
            }
            onMouseEnter={() => setHoveredId(char.id)}
            onMouseLeave={() => setHoveredId(null)}
          >
            {showInfo && (
              <CharacterTooltip
                name={char.name}
                isNPC={char.isNPC}
                health={char.health}
                maxHealth={char.maxHealth}
                animation={char.animation}
                isDead={char.isDead}
              />
            )}
            {dialogue && (
              <ThoughtBubble key={dialogue.tick} text={dialogue.thought} />
            )}
            <div className={styles.spriteWrapper}>
              {isSelected && <div className={styles.selectionBox} />}
              <SpriteCharacter
                config={spriteConfig}
                animation={char.animation}
                direction={char.direction}
                scale={char.isNPC ? 4 : 5}
              />
            </div>
            <span
              className={`${styles.characterName} ${
                char.isNPC
                  ? char.tacticalMode
                    ? styles[`npcName_${char.tacticalMode}`]
                    : styles.npcName
                  : ''
              }`}
            >
              {char.name}
            </span>
            {char.health != null && char.maxHealth != null && (
              <HeartHealth current={char.health} max={char.maxHealth} />
            )}
          </div>
        );
      })}
    </>
  );
}
