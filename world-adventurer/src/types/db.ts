// Database types for World Adventurer
// Types inferred from Prisma schema

import type { PrismaClient } from '@/generated/prisma/client';

type PrismaUser = NonNullable<Awaited<ReturnType<PrismaClient['user']['findFirst']>>>;
type PrismaStats = NonNullable<Awaited<ReturnType<PrismaClient['stats']['findFirst']>>>;
type PrismaWorldMap = NonNullable<Awaited<ReturnType<PrismaClient['worldMap']['findFirst']>>>;
type PrismaShopItem = NonNullable<Awaited<ReturnType<PrismaClient['shopItem']['findFirst']>>>;
type PrismaUserInventory = NonNullable<Awaited<ReturnType<PrismaClient['userInventory']['findFirst']>>>;
type PrismaQuest = NonNullable<Awaited<ReturnType<PrismaClient['quest']['findFirst']>>>;
type PrismaUserQuest = NonNullable<Awaited<ReturnType<PrismaClient['userQuest']['findFirst']>>>;

export type User = PrismaUser;
export type Stats = PrismaStats;
export type WorldMap = PrismaWorldMap;
export type ShopItem = PrismaShopItem;
export type UserInventory = PrismaUserInventory;
export type Quest = PrismaQuest;
export type UserQuest = PrismaUserQuest;

// Extended types with relations
export type UserWithStats = User & { stats: Stats | null };
export type UserInventoryWithItem = UserInventory & { item: ShopItem };
export type UserQuestWithQuest = UserQuest & { quest: Quest };

// JSON type for compatibility
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];
