'use server'

import {
  getOrCreateUser as _getOrCreateUser,
  getUserByWallet as _getUserByWallet,
  updateUserScore as _updateUserScore,
  addScore as _addScore,
  deductScore as _deductScore,
  updateUserName as _updateUserName,
  isUserVerified as _isUserVerified,
  verifyUser as _verifyUser,
  getWorldMaps as _getWorldMaps,
  getWorldMapById as _getWorldMapById,
  getWorldMapForLocation as _getWorldMapForLocation,
  getShopItems as _getShopItems,
  getUserInventory as _getUserInventory,
  buyItem as _buyItem,
  useItem as _useItem,
  getUserQuests as _getUserQuests,
  getQuests as _getQuests,
  claimQuestReward as _claimQuestReward,
  assignQuestsToUser as _assignQuestsToUser,
  updateQuestProgress as _updateQuestProgress,
} from './db'

// User
export async function getOrCreateUser(wallet: string, name?: string, avatar?: string) {
  return _getOrCreateUser(wallet, name, avatar)
}

export async function getUserByWallet(wallet: string) {
  return _getUserByWallet(wallet)
}

export async function updateUserScore(userId: string, score: number) {
  return _updateUserScore(userId, score)
}

export async function addScore(userId: string, amount: number) {
  return _addScore(userId, amount)
}

export async function deductScore(userId: string, amount: number) {
  return _deductScore(userId, amount)
}

export async function updateUserName(userId: string, name: string) {
  return _updateUserName(userId, name)
}

export async function isUserVerified(wallet: string) {
  return _isUserVerified(wallet)
}

export async function verifyUser(wallet: string, nullifierHash: string) {
  return _verifyUser(wallet, nullifierHash)
}

// Shop
export async function getShopItems() {
  return _getShopItems()
}

export async function getUserInventory(userId: string) {
  return _getUserInventory(userId)
}

export async function buyItem(userId: string, itemId: string) {
  return _buyItem(userId, itemId)
}

export async function useItem(userId: string, itemId: string) {
  return _useItem(userId, itemId)
}

// Quests
export async function getQuests() {
  return _getQuests()
}

export async function getUserQuests(userId: string) {
  return _getUserQuests(userId)
}

export async function claimQuestReward(userId: string, questId: string) {
  return _claimQuestReward(userId, questId)
}

export async function assignQuestsToUser(userId: string) {
  return _assignQuestsToUser(userId)
}

export async function updateQuestProgress(userId: string, eventType: string, eventValue: number) {
  return _updateQuestProgress(userId, eventType, eventValue)
}

// World Maps
export async function getWorldMaps() {
  return _getWorldMaps()
}

export async function getWorldMapById(id: string) {
  return _getWorldMapById(id)
}

export async function getWorldMapForLocation(lat: number, lng: number) {
  return _getWorldMapForLocation(lat, lng)
}
