import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getParticipantSession } from '@/lib/auth';

export async function GET() {
  const session = await getParticipantSession();
  if (!session) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const dbSession = await prisma.sessions.findUnique({
    where: { id: session.sessionId },
  });
  if (!dbSession) {
    return NextResponse.json({ error: 'Session missing' }, { status: 404 });
  }

  return NextResponse.json({
    session: {
      id: dbSession.id,
      name: dbSession.name,
      joinCode: dbSession.join_code,
      phase: dbSession.phase,
      status: dbSession.status,
      infoMessage: dbSession.info_message,
      contextBlurb: dbSession.context_blurb,
      lastUpdated: (dbSession.last_updated_at ?? dbSession.updated_at).toISOString(),
    },
    participant: {
      id: session.participantId,
      label: session.nickname,
    },
  });
}
