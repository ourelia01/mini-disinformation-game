import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { joinSchema } from '@/lib/validation';
import { setParticipantSession } from '@/lib/auth';
import { ensureAssignmentsForParticipant } from '@/lib/assignments';

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = joinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  try {
    const { joinCode, fullName } = parsed.data;
    const session = await prisma.sessions.findUnique({
      where: { join_code: joinCode },
    });
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    const anonymizedLabel = await generateAnonLabel(session.id);

    const participant = await prisma.participants.create({
      data: {
        session_id: session.id,
        full_name: fullName,
        anonymized_label: anonymizedLabel,
      },
    });

    await ensureAssignmentsForParticipant({
      participantId: participant.id,
      sessionId: session.id,
    });

    await setParticipantSession({
      participantId: participant.id,
      sessionId: session.id,
      nickname: anonymizedLabel,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Failed to handle participant join request', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function generateAnonLabel(sessionId: string) {
  let counter = (await prisma.participants.count({ where: { session_id: sessionId } })) + 1;
  while (true) {
    const label = `Anonymous ${String(counter).padStart(2, '0')}`;
    const existing = await prisma.participants.findFirst({
      where: { session_id: sessionId, anonymized_label: label },
      select: { id: true },
    });
    if (!existing) {
      return label;
    }
    counter += 1;
  }
}
