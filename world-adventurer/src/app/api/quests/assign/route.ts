import { NextRequest, NextResponse } from 'next/server';
import { assignQuestsToUser } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { userId } = await req.json();
    if (!userId) {
      return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
    }

    const quests = await assignQuestsToUser(userId);
    return NextResponse.json({ ok: true, quests });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
