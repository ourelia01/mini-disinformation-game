import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { isAdminAuthed } from '@/lib/auth';
import { votingQuestionSchema } from '@/lib/validation';
import { emitSessionUpdate, touchSessionLastUpdated, type SessionUpdateReason } from '@/lib/session-events';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const existing = await prisma.voting_questions.findUnique({
    where: { id },
    select: { session_id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Question not found' }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = votingQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  await prisma.voting_questions.update({
    where: { id },
    data: {
      session_id: parsed.data.sessionId,
      prompt: parsed.data.prompt,
      question_type: parsed.data.questionType,
      options: parsed.data.options ?? [],
      required: parsed.data.required,
      display_order: parsed.data.displayOrder,
    },
  });

  const now = new Date();
  await touchSessionLastUpdated(parsed.data.sessionId, now);
  emitSessionUpdate({
    sessionId: parsed.data.sessionId,
    reason: 'votes' as SessionUpdateReason,
    lastUpdated: now.toISOString(),
    message: 'Voting question updated',
  });

  if (existing.session_id !== parsed.data.sessionId) {
    await touchSessionLastUpdated(existing.session_id, now);
    emitSessionUpdate({
      sessionId: existing.session_id,
      reason: 'votes' as SessionUpdateReason,
      lastUpdated: now.toISOString(),
      message: 'Voting question moved',
    });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const existing = await prisma.voting_questions.findUnique({
    where: { id },
    select: { session_id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Question not found' }, { status: 404 });
  }

  await prisma.voting_questions.delete({ where: { id } });

  const now = new Date();
  await touchSessionLastUpdated(existing.session_id, now);
  emitSessionUpdate({
    sessionId: existing.session_id,
    reason: 'votes' as SessionUpdateReason,
    lastUpdated: now.toISOString(),
    message: 'Voting question removed',
  });

  return NextResponse.json({ ok: true });
}
