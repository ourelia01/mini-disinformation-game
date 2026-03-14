import { NextResponse, type NextRequest } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getParticipantSession } from '@/lib/auth';
import { votingResponseSchema } from '@/lib/validation';
import { formatVoteValueForStorage, serializeVotingQuestion } from '@/lib/voting';
import { emitSessionUpdate, touchSessionLastUpdated, type SessionUpdateReason } from '@/lib/session-events';

export async function POST(request: NextRequest) {
  const session = await getParticipantSession();
  if (!session) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const dbSession = await prisma.sessions.findUnique({
    where: { id: session.sessionId },
    select: { id: true, phase: true },
  });
  if (!dbSession) {
    return NextResponse.json({ error: 'Session missing' }, { status: 404 });
  }

  if (dbSession.phase !== 'voting') {
    return NextResponse.json({ error: 'Voting is closed' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = votingResponseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  const questionIds = parsed.data.responses.map((entry) => entry.questionId);
  const questions = await prisma.voting_questions.findMany({
    where: {
      id: { in: questionIds },
      session_id: session.sessionId,
    },
  });

  const questionMap = new Map(questions.map((question) => [question.id, serializeVotingQuestion(question)]));

  const sanitized: Array<{ questionId: string; value: string | string[] }> = [];
  for (const response of parsed.data.responses) {
    const question = questionMap.get(response.questionId);
    if (!question) {
      continue;
    }
    try {
      const value = formatVoteValueForStorage(question, response.value as string | string[]);
      sanitized.push({ questionId: response.questionId, value });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Invalid response value';
      return NextResponse.json({ error: message }, { status: 400 });
    }
  }

  if (sanitized.length === 0) {
    return NextResponse.json({ ok: true });
  }

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const votingVotes = (tx as unknown as VotingVotesDelegate).voting_votes;
    for (const entry of sanitized) {
      await votingVotes.upsert({
        where: {
          session_id_participant_id_question_id: {
            session_id: session.sessionId,
            participant_id: session.participantId,
            question_id: entry.questionId,
          },
        },
        update: {
          response: entry.value as Prisma.InputJsonValue,
        },
        create: {
          session_id: session.sessionId,
          participant_id: session.participantId,
          question_id: entry.questionId,
          response: entry.value as Prisma.InputJsonValue,
        },
      });
    }
  });

  await touchSessionLastUpdated(session.sessionId, now);

  emitSessionUpdate({
    sessionId: session.sessionId,
    reason: 'votes' as SessionUpdateReason,
    lastUpdated: now.toISOString(),
  });

  return NextResponse.json({ ok: true });
}

type VotingVotesDelegate = {
  voting_votes: {
    upsert: (args: {
      where: {
        session_id_participant_id_question_id: {
          session_id: string;
          participant_id: string;
          question_id: string;
        };
      };
      update: { response: Prisma.InputJsonValue };
      create: {
        session_id: string;
        participant_id: string;
        question_id: string;
        response: Prisma.InputJsonValue;
      };
    }) => Prisma.PrismaPromise<unknown>;
  };
};
