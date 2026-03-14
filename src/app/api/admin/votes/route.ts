import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { isAdminAuthed } from '@/lib/auth';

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

  const votes = await ((prisma as unknown as {
    voting_votes: {
      findMany: (args: unknown) => Promise<
        Array<{
          id: string;
          question_id: string;
          response: unknown;
          created_at: Date;
          updated_at: Date;
          participant: { anonymized_label: string } | null;
          question: { prompt: string; question_type: string };
        }>
      >;
    };
  }).voting_votes.findMany({
    where: { session_id: sessionId },
    select: {
      id: true,
      question_id: true,
      response: true,
      created_at: true,
      updated_at: true,
      participant: { select: { anonymized_label: true } },
      question: { select: { prompt: true, question_type: true } },
    },
    orderBy: { updated_at: 'desc' },
  }));

  return NextResponse.json({
    session,
    votes: votes.map((vote) => ({
      id: vote.id,
      questionId: vote.question_id,
      questionPrompt: vote.question.prompt,
      questionType: vote.question.question_type,
      participantLabel: vote.participant?.anonymized_label ?? 'Anonymous',
      value: vote.response,
      createdAt: vote.created_at.toISOString(),
      updatedAt: vote.updated_at.toISOString(),
    })),
  });
}
