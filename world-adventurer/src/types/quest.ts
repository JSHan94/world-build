export interface Quest {
  id: string;
  title: string;
  description: string;
  type: string;
  objective: { type: string; target: number };
  reward: number;
}

export interface UserQuest {
  id: string;
  quest: Quest;
  progress: number;
  completed: boolean;
  claimedAt: string | null;
}
