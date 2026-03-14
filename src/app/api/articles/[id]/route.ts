import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { getParticipantSession } from '@/lib/auth';
import { ensureAssignmentsForParticipant } from '@/lib/assignments';
import { formatComments } from '@/lib/comments';
import { isPhaseAlignedWithStage } from '@/lib/session-phase';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getParticipantSession();
  if (!session) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: 'Article id missing' }, { status: 400 });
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

  const lastUpdated = (dbSession.last_updated_at ?? dbSession.updated_at).toISOString();

  const articleRecord = await prisma.articles.findUnique({ where: { id } });
  if (!articleRecord) {
    return NextResponse.json({ error: 'Article not found' }, { status: 404 });
  }

  if (!isPhaseAlignedWithStage(dbSession.phase, articleRecord.stage_num)) {
    return NextResponse.json(
      {
        error: 'phase_mismatch',
        phase: dbSession.phase,
        articleStage: articleRecord.stage_num,
      },
      { status: 409 }
    );
  }

  if (articleRecord.stage_num === 1) {
    if (!articleRecord.body_md) {
      return NextResponse.json({ error: 'Article content missing' }, { status: 400 });
    }
    const allowComments = dbSession.phase === 'stage2';
    const comments = allowComments
      ? await prisma.comments.findMany({
          where: { session_id: dbSession.id, article_id: id },
          include: {
            participant: { select: { full_name: true, anonymized_label: true } },
          },
          orderBy: { created_at: 'asc' },
        })
      : [];

    return NextResponse.json({
      phase: dbSession.phase,
      lastUpdated,
      article: {
        id: articleRecord.id,
        slug: articleRecord.slug,
        title: articleRecord.title,
        task: articleRecord.task,
        topicTag: articleRecord.topic_tag,
        stage: articleRecord.stage_num,
      },
      variant: {
        id: `${articleRecord.id}-default`,
        title: articleRecord.title,
        description: null,
        bodyMd: articleRecord.body_md,
      },
      comments: formatComments(comments),
    });
  }

  const assignment = await prisma.article_assignments.findUnique({
    where: {
      participant_id_article_id: {
        participant_id: dbParticipant.id,
        article_id: id,
      },
    },
    include: {
      variant: true,
      article: true,
    },
  });

  if (!assignment) {
    return NextResponse.json({ error: 'Assignment missing' }, { status: 404 });
  }

  const allowComments = dbSession.phase === 'stage2';
  const comments = allowComments
    ? await prisma.comments.findMany({
        where: {
          session_id: dbSession.id,
          article_id: id,
        },
        include: {
          participant: {
            select: {
              full_name: true,
              anonymized_label: true,
            },
          },
        },
        orderBy: { created_at: 'asc' },
      })
    : [];

    return NextResponse.json({
      phase: dbSession.phase,
      lastUpdated,
      article: {
      id: assignment.article.id,
      slug: assignment.article.slug,
      title: assignment.article.title,
      task: assignment.article.task,
      topicTag: assignment.article.topic_tag,
      stage: assignment.article.stage_num,
    },
    variant: {
      id: assignment.variant.id,
      title: assignment.variant.title,
      description: assignment.variant.description,
      bodyMd: assignment.variant.body_md,
    },
    comments: formatComments(comments),
  });
}
