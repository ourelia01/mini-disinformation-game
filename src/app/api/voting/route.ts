import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getParticipantSession } from '@/lib/auth';
import { coerceQuestionOptions } from '@/lib/voting';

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

  const lastUpdated = (
    (dbSession as { last_updated_at?: Date | null }).last_updated_at ?? dbSession.updated_at
  ).toISOString();

  if (dbSession.phase !== 'voting' && dbSession.phase !== 'results') {
    return NextResponse.json({ phase: dbSession.phase, questions: [], answers: {}, lastUpdated });
  }

  type VoteRow = { question_id: string; response: unknown };
  const [questions, votes] = await Promise.all([
    prisma.voting_questions.findMany({
      where: { session_id: session.sessionId },
      orderBy: [{ display_order: 'asc' }, { created_at: 'asc' }],
    }),
    ((prisma as unknown as { voting_votes: { findMany: (args: unknown) => Promise<VoteRow[]> } }).voting_votes.findMany({
      where: {
        session_id: session.sessionId,
        participant_id: session.participantId,
      },
      select: { question_id: true, response: true },
    })),
  ]);

  const answers = Object.fromEntries(votes.map((vote) => [vote.question_id, vote.response]));

  return NextResponse.json({
    phase: dbSession.phase,
    lastUpdated,
    questions: questions.map((question) => ({
      id: question.id,
      prompt: question.prompt,
      type: question.question_type,
      options: coerceQuestionOptions(question.options),
      required: question.required,
    })),
    answers,
  });
}
