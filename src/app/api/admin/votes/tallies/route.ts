import { NextResponse, type NextRequest } from 'next/server';
import { isAdminAuthed } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getSessionVotingTallies } from '@/lib/voting';

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const sessionId = url.searchParams.get('sessionId');
  if (!sessionId) {
    return NextResponse.json({ error: 'sessionId required' }, { status: 400 });
  }

  const session = await prisma.sessions.findUnique({
    where: { id: sessionId },
    select: { id: true, name: true, phase: true },
  });
  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  const tallies = await getSessionVotingTallies(sessionId);
  return NextResponse.json({ session, tallies });
}
