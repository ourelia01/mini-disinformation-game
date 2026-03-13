import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getParticipantSession } from '@/lib/auth';
import { ensureAssignmentsForParticipant } from '@/lib/assignments';
import { getStageForPhase } from '@/lib/session-phase';

export async function GET() {
  const session = await getParticipantSession();
  if (!session) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const dbParticipant = await prisma.participants.findUnique({
    where: { id: session.participantId },
  });
  if (!dbParticipant) {
    return NextResponse.json({ error: 'Participant missing' }, { status: 404 });
  }

  const dbSession = await prisma.sessions.findUnique({
    where: { id: session.sessionId },
  });
  if (!dbSession) {
    return NextResponse.json({ error: 'Session missing' }, { status: 404 });
  }

  await ensureAssignmentsForParticipant({
    participantId: dbParticipant.id,
    sessionId: dbSession.id,
  });

  const activeStage = getStageForPhase(dbSession.phase);

  const lastUpdated = (dbSession.last_updated_at ?? dbSession.updated_at).toISOString();

  if (!activeStage) {
    return NextResponse.json({ phase: dbSession.phase, articles: [], lastUpdated });
  }

  if (activeStage === 1) {
    const stageOneArticles = await prisma.articles.findMany({
      where: { stage_num: 1 },
      orderBy: { created_at: 'asc' },
    });
    return NextResponse.json({
      phase: dbSession.phase,
      lastUpdated,
      articles: stageOneArticles.map((article) => ({
        articleId: article.id,
        slug: article.slug,
        title: article.title,
        topicTag: article.topic_tag,
        stage: article.stage_num,
        task: article.task,
        variantId: null,
        variantKey: null,
        bodyMd: article.body_md,
        description: null,
      })),
    });
  }

  const assignments = await prisma.article_assignments.findMany({
    where: {
      participant_id: dbParticipant.id,
      session_id: dbSession.id,
      article: { stage_num: activeStage },
    },
    include: {
      article: true,
      variant: true,
    },
    orderBy: { created_at: 'asc' },
  });

  return NextResponse.json({
    phase: dbSession.phase,
    lastUpdated,
    articles: assignments.map((assignment) => ({
      articleId: assignment.article_id,
      slug: assignment.article.slug,
      title: assignment.variant.title,
      topicTag: assignment.article.topic_tag,
      stage: assignment.article.stage_num,
      task: assignment.article.task,
      variantId: assignment.variant_id,
      variantKey: assignment.variant.variant,
      bodyMd: assignment.variant.body_md,
      description: assignment.variant.description,
    })),
  });
}
