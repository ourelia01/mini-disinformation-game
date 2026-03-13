import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { touchSessionLastUpdated } from '@/lib/session-events';

type AssignmentClient = typeof prisma;

export async function ensureAssignmentsForParticipant({
  participantId,
  sessionId,
}: {
  participantId: string;
  sessionId: string;
}): Promise<void> {
  // Stage 2 assignments are now triggered manually by admins. Stage 1
  // no longer requires variant records, so we intentionally leave this as a no-op.
  void participantId;
  void sessionId;
}

export async function ensureAssignmentsForSession({
  sessionId,
}: {
  sessionId: string;
}): Promise<void> {
  void sessionId;
}

export async function assignStageTwoVariants({
  sessionId,
}: {
  sessionId: string;
}, client: AssignmentClient = prisma) {
  const stageTwoArticles = await client.articles.findMany({
    where: { stage_num: 2 },
    include: { variants: true },
  });
  if (stageTwoArticles.length === 0) {
    throw new Error('No stage 2 articles configured. Add one in Content first.');
  }

  const participants = await client.participants.findMany({
    where: { session_id: sessionId },
    select: { id: true },
  });
  if (participants.length === 0) {
    return [];
  }

  const assignmentsSummary: Array<{ articleId: string; counts: Record<string, number> }> = [];

  for (const article of stageTwoArticles) {
    const variantA = article.variants.find((variant) => variant.variant === 'A');
    const variantB = article.variants.find((variant) => variant.variant === 'B');
    if (!variantA || !variantB) {
      throw new Error('Stage 2 article requires both Variant A and Variant B.');
    }

    await client.article_assignments.deleteMany({
      where: {
        session_id: sessionId,
        article_id: article.id,
      },
    });

    const shuffled = [...participants].sort(() => Math.random() - 0.5);
    const halfway = Math.ceil(shuffled.length / 2);
    const groupA = shuffled.slice(0, halfway);
    const groupB = shuffled.slice(halfway);

    const records = [
      ...groupA.map((participant) => ({
        session_id: sessionId,
        participant_id: participant.id,
        article_id: article.id,
        variant_id: variantA.id,
      })),
      ...groupB.map((participant) => ({
        session_id: sessionId,
        participant_id: participant.id,
        article_id: article.id,
        variant_id: variantB.id,
      })),
    ];

    if (records.length) {
      await client.article_assignments.createMany({ data: records });
    }

    assignmentsSummary.push({
      articleId: article.id,
      counts: {
        A: groupA.length,
        B: groupB.length,
      },
    });
  }

  return assignmentsSummary;
}

export async function setStageTwoAssignment({
  sessionId,
  participantId,
  articleId,
  variantKey,
}: {
  sessionId: string;
  participantId: string;
  articleId: string;
  variantKey: 'A' | 'B' | null;
}, client: AssignmentClient = prisma) {
  const participant = await client.participants.findUnique({
    where: { id: participantId },
  });
  if (!participant || participant.session_id !== sessionId) {
    throw new Error('Participant not found in this session.');
  }

  const article = await client.articles.findFirst({
    where: { id: articleId, stage_num: 2 },
    include: { variants: true },
  });
  if (!article) {
    throw new Error('Stage 2 article not found.');
  }

  if (!variantKey) {
    await client.article_assignments.deleteMany({
      where: {
        session_id: sessionId,
        participant_id: participantId,
        article_id: articleId,
      },
    });
    return { removed: true };
  }

  const variant = article.variants.find((item) => item.variant === variantKey);
  if (!variant) {
    throw new Error('Variant not configured for this article.');
  }

  await client.article_assignments.upsert({
    where: {
      participant_id_article_id: {
        participant_id: participantId,
        article_id: articleId,
      },
    },
    update: {
      variant_id: variant.id,
    },
    create: {
      session_id: sessionId,
      participant_id: participantId,
      article_id: articleId,
      variant_id: variant.id,
    },
  });

  return { variantKey };
}

export async function resetSessionToIntro({
  sessionId,
}: {
  sessionId: string;
}, client: AssignmentClient = prisma) {
  const session = await client.sessions.findUnique({
    where: { id: sessionId },
  });
  if (!session) {
    throw new Error('Session not found');
  }

  const now = new Date();
  const [commentsResult, assignmentsResult, votingVotesResult, votingQuestionsResult, , phaseDeleteResult] =
    await client.$transaction([
      client.comments.deleteMany({ where: { session_id: sessionId } }),
      client.article_assignments.deleteMany({ where: { session_id: sessionId } }),
      (client as unknown as VotingVotesDeleteDelegate).voting_votes.deleteMany({ where: { session_id: sessionId } }),
      client.voting_questions.deleteMany({ where: { session_id: sessionId } }),
      client.sessions.update({
        where: { id: sessionId },
        data: {
          phase: 'intro',
          phase_opened_at: now,
        },
      }),
      client.session_phase_events.deleteMany({ where: { session_id: sessionId } }),
    ]);

  await client.session_phase_events.create({
    data: {
      session_id: sessionId,
      phase: 'intro',
      opened_at: now,
    },
  });

  await touchSessionLastUpdated(sessionId, now);

  return {
    phase: 'intro',
    lastUpdatedAt: now,
    cleared: {
      comments: commentsResult.count,
      assignments: assignmentsResult.count,
      votingVotes: votingVotesResult.count,
      votingQuestions: votingQuestionsResult.count,
      phaseHistory: phaseDeleteResult.count,
    },
  };
}

type VotingVotesDeleteDelegate = {
  voting_votes: {
    deleteMany: (args: { where?: { session_id?: string } }) => Prisma.PrismaPromise<{ count: number }>;
  };
};
