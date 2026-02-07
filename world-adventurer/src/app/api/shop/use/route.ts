import { NextRequest, NextResponse } from 'next/server';
/* eslint-disable react-hooks/rules-of-hooks -- useItem is a DB function, not a React hook */
import { useItem } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { userId, itemId } = await req.json();
    if (!userId || !itemId) {
      return NextResponse.json({ error: 'Missing userId or itemId' }, { status: 400 });
    }

    const result = await useItem(userId, itemId);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    const status = message === 'Item not in inventory' ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
