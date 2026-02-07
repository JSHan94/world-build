import { NextRequest, NextResponse } from 'next/server';
import { buyItem } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { userId, itemId } = await req.json();
    if (!userId || !itemId) {
      return NextResponse.json({ error: 'Missing userId or itemId' }, { status: 400 });
    }

    const result = await buyItem(userId, itemId);
    return NextResponse.json({ ok: true, inventory: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    const status = message === 'Not enough score' ? 400 : message === 'Item not found' || message === 'User not found' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
