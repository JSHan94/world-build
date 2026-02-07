export interface ShopItem {
  id: string;
  name: string;
  description: string;
  category: string;
  stat: string | null;
  boostAmount: number;
  price: number;
  rarity: string;
  iconId: string | null;
}

export interface InventoryItem {
  id: string;
  userId: string;
  itemId: string;
  quantity: number;
  item: ShopItem;
}
