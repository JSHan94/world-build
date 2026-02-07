-- =============================================
-- SHOP ITEMS SEED DATA
-- =============================================

-- Potions (stat boosters - consumable)
INSERT INTO shop_items (name, description, category, stat, "boostAmount", price, rarity, icon_id) VALUES
  ('Power Elixir', 'A bubbling red potion. Permanently boosts STR by 1.', 'potion', 'str', 1, 50, 'common', 'potion-red'),
  ('Warrior''s Brew', 'Forged in dragonfire. Permanently boosts STR by 3.', 'potion', 'str', 3, 200, 'rare', 'potion-red'),
  ('Swift Tonic', 'Light as the wind. Permanently boosts AGI by 1.', 'potion', 'agi', 1, 50, 'common', 'potion-blue'),
  ('Phantom Draught', 'Move like a shadow. Permanently boosts AGI by 3.', 'potion', 'agi', 3, 200, 'rare', 'potion-blue'),
  ('Mind Dew', 'Sharpens the senses. Permanently boosts INT by 1.', 'potion', 'int', 1, 50, 'common', 'potion-green'),
  ('Sage''s Nectar', 'Ancient wisdom condensed. Permanently boosts INT by 3.', 'potion', 'int', 3, 200, 'rare', 'potion-green'),
  ('Lucky Charm Elixir', 'Liquid fortune. Permanently boosts LUK by 1.', 'potion', 'luk', 1, 50, 'common', 'potion-gold'),
  ('Fortune''s Kiss', 'Blessed by fate. Permanently boosts LUK by 3.', 'potion', 'luk', 3, 200, 'rare', 'potion-gold');

-- Weapons (STR-based, higher tier)
INSERT INTO shop_items (name, description, category, stat, "boostAmount", price, rarity, icon_id) VALUES
  ('Rusty Blade', 'Better than nothing. +2 STR.', 'weapon', 'str', 2, 100, 'common', 'sword-basic'),
  ('Steel Longsword', 'Reliable and sharp. +5 STR.', 'weapon', 'str', 5, 350, 'rare', 'sword-steel'),
  ('Shadowfang', 'Drinks the light around it. +8 STR.', 'weapon', 'str', 8, 800, 'epic', 'sword-shadow'),
  ('Worldbreaker', 'Legendary blade of the ancients. +12 STR.', 'weapon', 'str', 12, 2000, 'legendary', 'sword-legendary');

-- Armor (balanced stat boosts)
INSERT INTO shop_items (name, description, category, stat, "boostAmount", price, rarity, icon_id) VALUES
  ('Leather Vest', 'Basic protection. +2 AGI.', 'armor', 'agi', 2, 100, 'common', 'armor-leather'),
  ('Chain Mail', 'Solid defense. +4 STR, also toughens you up.', 'armor', 'str', 4, 300, 'rare', 'armor-chain'),
  ('Mystic Robe', 'Woven with enchantments. +6 INT.', 'armor', 'int', 6, 600, 'epic', 'armor-mystic'),
  ('Dragon Scale Armor', 'Nearly indestructible. +10 STR.', 'armor', 'str', 10, 1500, 'legendary', 'armor-dragon');

-- Accessories (various stat boosts)
INSERT INTO shop_items (name, description, category, stat, "boostAmount", price, rarity, icon_id) VALUES
  ('Copper Ring', 'A simple ring. +1 LUK.', 'accessory', 'luk', 1, 75, 'common', 'ring-copper'),
  ('Energy Amulet', 'Hums with power. +3 INT.', 'accessory', 'int', 3, 250, 'rare', 'amulet-energy'),
  ('Cloak of Shadows', 'Hard to see, harder to hit. +5 AGI.', 'accessory', 'agi', 5, 500, 'epic', 'cloak-shadow'),
  ('Crown of Fortune', 'Luck favors the bold. +8 LUK.', 'accessory', 'luk', 8, 1200, 'legendary', 'crown-fortune');


-- =============================================
-- QUESTS SEED DATA
-- =============================================

-- Combat quests
INSERT INTO quests (title, description, type, objective, reward) VALUES
  ('First Blood', 'Defeat your first NPC in combat.', 'combat', '{"type": "npc_kill", "target": 1}', 50),
  ('Monster Hunter', 'Defeat 5 NPCs. Show them who''s boss.', 'combat', '{"type": "npc_kill", "target": 5}', 200),
  ('Slayer', 'Defeat 15 NPCs. You''re a force of nature.', 'combat', '{"type": "npc_kill", "target": 15}', 500),
  ('Damage Dealer', 'Deal a total of 100 damage to NPCs.', 'combat', '{"type": "damage_dealt", "target": 100}', 150),
  ('Wrecking Ball', 'Deal a total of 500 damage to NPCs.', 'combat', '{"type": "damage_dealt", "target": 500}', 400),
  ('Tactician', 'Get 5 counter-play bonuses.', 'combat', '{"type": "counter_play", "target": 5}', 150),
  ('Master Strategist', 'Get 20 counter-play bonuses.', 'combat', '{"type": "counter_play", "target": 20}', 500);

-- Survival quests
INSERT INTO quests (title, description, type, objective, reward) VALUES
  ('Survivor', 'Survive for 60 seconds in a single session.', 'survival', '{"type": "survival_time", "target": 60}', 100),
  ('Endurance', 'Survive for 180 seconds. Outlast the escalation.', 'survival', '{"type": "survival_time", "target": 180}', 300),
  ('Into the Storm', 'Reach the Aggressive escalation phase.', 'survival', '{"type": "phase_reached", "target": 3}', 200),
  ('Apocalypse Survivor', 'Reach the Apocalypse escalation phase.', 'survival', '{"type": "phase_reached", "target": 5}', 600);

-- Score quests
INSERT INTO quests (title, description, type, objective, reward) VALUES
  ('Score Chaser', 'Reach 100 score in a single session.', 'collect', '{"type": "score_reached", "target": 100}', 100),
  ('High Roller', 'Reach 500 score in a single session.', 'collect', '{"type": "score_reached", "target": 500}', 300),
  ('Score Legend', 'Reach 1000 score in a single session.', 'collect', '{"type": "score_reached", "target": 1000}', 800);

-- Strategy quests
INSERT INTO quests (title, description, type, objective, reward) VALUES
  ('Versatile Fighter', 'Use all 3 strategies in a single session.', 'explore', '{"type": "strategy_variety", "target": 3}', 100),
  ('Adaptive', 'Switch strategies 10 times.', 'explore', '{"type": "strategy_switch", "target": 10}', 150),
  ('Unpredictable', 'Switch strategies 50 times.', 'explore', '{"type": "strategy_switch", "target": 50}', 400);
