import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const { wallet, score } = await req.json();
    if (!wallet || typeof score !== 'number') {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }
    const user = await prisma.user.findUnique({ where: { wallet } });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    // Only update if new score is higher
    if (score > user.score) {
      await prisma.user.update({ where: { wallet }, data: { score } });
    }
    return NextResponse.json({ ok: true, score: Math.max(score, user.score) });
  } catch (error) {
    console.error('Score sync error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
