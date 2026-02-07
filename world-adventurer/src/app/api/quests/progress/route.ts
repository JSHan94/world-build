import { NextRequest, NextResponse } from 'next/server';
import { updateQuestProgress } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { userId, eventType, eventValue } = await req.json();
    if (!userId || !eventType || eventValue === undefined) {
      return NextResponse.json(
        { error: 'Missing userId, eventType, or eventValue' },
        { status: 400 },
      );
    }

    const results = await updateQuestProgress(userId, eventType, eventValue);
    return NextResponse.json({ ok: true, updated: results });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
