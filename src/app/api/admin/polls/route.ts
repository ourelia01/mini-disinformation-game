import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { isAdminAuthed } from '@/lib/auth';
import { votingQuestionSchema } from '@/lib/validation';
import { getSessionVotingTallies } from '@/lib/voting';
import { emitSessionUpdate, touchSessionLastUpdated, type SessionUpdateReason } from '@/lib/session-events';

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const sessionId = url.searchParams.get('sessionId');
  const includeTallies = url.searchParams.get('includeTallies') === '1';

  const questions = await prisma.voting_questions.findMany({
    where: sessionId ? { session_id: sessionId } : undefined,
    orderBy: [{ session_id: 'asc' }, { display_order: 'asc' }],
  });

  const payload: Record<string, unknown> = { questions };
  if (includeTallies && sessionId) {
    payload.tallies = await getSessionVotingTallies(sessionId);
  }

  return NextResponse.json(payload);
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = votingQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  const question = await prisma.voting_questions.create({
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
    message: 'Voting question added',
  });

  return NextResponse.json({ id: question.id });
}
