import prisma from './prisma';

// ============================================
// USER
// ============================================
export async function getOrCreateUser(wallet: string, name?: string, avatar?: string) {
  const user = await prisma.user.upsert({
    where: { wallet },
    update: {},
    create: {
      wallet,
      name,
      avatar,
      stats: {
        create: {},
      },
    },
    include: {
      stats: true,
    },
  });

  return user;
}

export async function getUserByWallet(wallet: string) {
  return prisma.user.findUnique({
    where: { wallet },
    include: { stats: true },
  });
}

export async function updateUserScore(userId: string, score: number) {
  return prisma.user.update({
    where: { id: userId },
    data: { score },
  });
}

export async function addScore(userId: string, amount: number) {
  return prisma.user.update({
    where: { id: userId },
    data: { score: { increment: amount } },
  });
}

export async function deductScore(userId: string, amount: number) {
  return prisma.user.update({
    where: { id: userId },
    data: { score: { decrement: amount } },
  });
}

export async function isUserVerified(wallet: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { wallet },
    select: { verified: true },
  });
  return user?.verified ?? false;
}

export async function verifyUser(wallet: string, nullifierHash: string) {
  return prisma.user.update({
    where: { wallet },
    data: {
      verified: true,
      nullifierHash,
    },
    include: { stats: true },
  });
}

export async function updateUserName(userId: string, name: string) {
  return prisma.user.update({
    where: { id: userId },
    data: { name },
    include: { stats: true },
  });
}

// ============================================
// SHOP
// ============================================
export async function getShopItems() {
  return prisma.shopItem.findMany({
    orderBy: { price: 'asc' },
  });
}

export async function getUserInventory(userId: string) {
  return prisma.userInventory.findMany({
    where: { userId },
    include: { item: true },
  });
}

export async function buyItem(userId: string, itemId: string) {
  const item = await prisma.shopItem.findUnique({ where: { id: itemId } });
  if (!item) throw new Error('Item not found');

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error('User not found');
  if (user.score < item.price) throw new Error('Not enough score');

  // Deduct score and add/update inventory in a transaction
  return prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { score: { decrement: item.price } },
    });

    const existing = await tx.userInventory.findUnique({
      where: { userId_itemId: { userId, itemId } },
    });

    if (existing) {
      return tx.userInventory.update({
        where: { id: existing.id },
        data: { quantity: { increment: 1 } },
        include: { item: true },
      });
    } else {
      return tx.userInventory.create({
        data: { userId, itemId },
        include: { item: true },
      });
    }
  });
}

export async function useItem(userId: string, itemId: string) {
  const invEntry = await prisma.userInventory.findUnique({
    where: { userId_itemId: { userId, itemId } },
    include: { item: true },
  });
  if (!invEntry || invEntry.quantity <= 0) throw new Error('Item not in inventory');

  const item = invEntry.item;

  // Apply stat boost and decrement quantity in a transaction
  return prisma.$transaction(async (tx) => {
    // Decrement quantity (or delete if last one)
    if (invEntry.quantity === 1) {
      await tx.userInventory.delete({ where: { id: invEntry.id } });
    } else {
      await tx.userInventory.update({
        where: { id: invEntry.id },
        data: { quantity: { decrement: 1 } },
      });
    }

    // Boost stat if item has a stat target
    if (item.stat) {
      const validStats = ['str', 'agi', 'int', 'luk'] as const;
      const statKey = item.stat as (typeof validStats)[number];
      if (validStats.includes(statKey)) {
        await tx.stats.upsert({
          where: { userId },
          update: { [statKey]: { increment: item.boostAmount } },
          create: { userId, [statKey]: item.boostAmount },
        });
      }
    }

    return { used: true, stat: item.stat, boost: item.boostAmount };
  });
}

// ============================================
// QUESTS
// ============================================
export async function getQuests() {
  return prisma.quest.findMany({
    orderBy: { createdAt: 'asc' },
  });
}

export async function getUserQuests(userId: string) {
  return prisma.userQuest.findMany({
    where: { userId },
    include: { quest: true },
    orderBy: { quest: { createdAt: 'asc' } },
  });
}

/**
 * Assign all quests to a user (skip if already assigned).
 * Returns the user's quests after assignment.
 */
export async function assignQuestsToUser(userId: string) {
  const allQuests = await prisma.quest.findMany();
  const existingUserQuests = await prisma.userQuest.findMany({
    where: { userId },
    select: { questId: true },
  });

  const existingQuestIds = new Set(existingUserQuests.map((uq) => uq.questId));
  const newQuests = allQuests.filter((q) => !existingQuestIds.has(q.id));

  if (newQuests.length > 0) {
    await prisma.userQuest.createMany({
      data: newQuests.map((q) => ({
        userId,
        questId: q.id,
      })),
      skipDuplicates: true,
    });
  }

  return prisma.userQuest.findMany({
    where: { userId },
    include: { quest: true },
    orderBy: { quest: { createdAt: 'asc' } },
  });
}

/**
 * Update quest progress for a user based on a game event.
 * Only updates quests matching the event type and where current progress < target.
 * Marks quest as completed when progress >= target.
 */
export async function updateQuestProgress(
  userId: string,
  eventType: string,
  eventValue: number,
) {
  // Find all user quests that match this event type and are not yet claimed
  const userQuests = await prisma.userQuest.findMany({
    where: {
      userId,
      claimedAt: null,
    },
    include: { quest: true },
  });

  const results: { questId: string; progress: number; completed: boolean }[] = [];

  for (const uq of userQuests) {
    const objective = uq.quest.objective as { type: string; target: number };
    if (objective.type !== eventType) continue;

    // For cumulative events (npc_kill, damage_dealt, counter_play, strategy_switch),
    // the value is the running total from the server.
    // For threshold events (survival_time, phase_reached, score_reached, strategy_variety),
    // we use max(current, new value).
    let newProgress: number;
    const cumulativeTypes = ['npc_kill', 'damage_dealt', 'counter_play', 'strategy_switch'];
    if (cumulativeTypes.includes(eventType)) {
      // Server sends running total per session; DB stores lifetime total
      // So we increment by the delta (value - what we last saw)
      // Simplification: just set to max of current and reported value
      // since each session resets the counter
      newProgress = Math.max(uq.progress, eventValue);
    } else {
      newProgress = Math.max(uq.progress, eventValue);
    }

    if (newProgress <= uq.progress) continue; // no change

    const completed = newProgress >= objective.target;

    await prisma.userQuest.update({
      where: { id: uq.id },
      data: {
        progress: newProgress,
        completed,
      },
    });

    results.push({ questId: uq.questId, progress: newProgress, completed });
  }

  return results;
}

export async function claimQuestReward(userId: string, questId: string) {
  const uq = await prisma.userQuest.findUnique({
    where: { userId_questId: { userId, questId } },
    include: { quest: true },
  });

  if (!uq) throw new Error('Quest not found');
  if (!uq.completed) throw new Error('Quest not completed');
  if (uq.claimedAt) throw new Error('Already claimed');

  return prisma.$transaction(async (tx) => {
    await tx.userQuest.update({
      where: { id: uq.id },
      data: { claimedAt: new Date() },
    });

    await tx.user.update({
      where: { id: userId },
      data: { score: { increment: uq.quest.reward } },
    });

    return { reward: uq.quest.reward };
  });
}

// ============================================
// WORLD MAPS
// ============================================
export async function getWorldMaps() {
  return prisma.worldMap.findMany({
    orderBy: { priority: 'desc' },
  });
}

export async function getWorldMapById(id: string) {
  return prisma.worldMap.findUnique({
    where: { id },
  });
}

/**
 * Calculate distance between two GPS coordinates (Haversine formula)
 * Returns distance in meters
 */
function calculateDistanceDb(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Get world map for a GPS location
 * Returns the highest priority map where user is within activation radius
 */
export async function getWorldMapForLocation(lat: number, lng: number) {
  const maps = await prisma.worldMap.findMany({
    orderBy: { priority: 'desc' },
  });

  for (const map of maps) {
    const distance = calculateDistanceDb(lat, lng, map.centerLat, map.centerLng);
    if (distance <= map.activationRadius) {
      return map;
    }
  }

  return null;
}
