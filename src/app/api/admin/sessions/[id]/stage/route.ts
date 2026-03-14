import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { isAdminAuthed } from '@/lib/auth';
import { sessionPhaseSchema } from '@/lib/validation';
import { emitSessionUpdate, formatPhaseMessage } from '@/lib/session-events';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = sessionPhaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  const session = await prisma.sessions.findUnique({
    where: { id },
  });
  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  const orderedPhases = ['intro', 'stage1', 'stage2', 'voting', 'results'] as const;
  const currentIndex = orderedPhases.indexOf(session.phase as typeof orderedPhases[number]);
  let nextPhase = session.phase as typeof orderedPhases[number];

  if (parsed.data.action === 'advance') {
    nextPhase = orderedPhases[Math.min(orderedPhases.length - 1, currentIndex + 1)];
  } else if (parsed.data.phase) {
    nextPhase = parsed.data.phase;
  }

  if (nextPhase === session.phase) {
    return NextResponse.json({ ok: true, phase: session.phase });
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.sessions.update({
      where: { id },
      data: {
        phase: nextPhase,
        phase_opened_at: now,
        last_updated_at: now,
      },
    }),
    prisma.session_phase_events.updateMany({
      where: { session_id: id, closed_at: null },
      data: { closed_at: now },
    }),
    prisma.session_phase_events.create({
      data: {
        session_id: id,
        phase: nextPhase,
        opened_at: now,
      },
    }),
  ]);

  emitSessionUpdate({
    sessionId: id,
    reason: 'phase-change',
    phase: nextPhase,
    lastUpdated: now.toISOString(),
    message: formatPhaseMessage(nextPhase),
  });

  return NextResponse.json({ ok: true, phase: nextPhase, lastUpdated: now.toISOString() });
}
