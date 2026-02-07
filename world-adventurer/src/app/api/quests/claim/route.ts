import { NextRequest, NextResponse } from 'next/server';
import { claimQuestReward } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { userId, questId } = await req.json();
    if (!userId || !questId) {
      return NextResponse.json({ error: 'Missing userId or questId' }, { status: 400 });
    }

    const result = await claimQuestReward(userId, questId);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    const status = message === 'Already claimed' || message === 'Quest not completed' ? 400 : message === 'Quest not found' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
