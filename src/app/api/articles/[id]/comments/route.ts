import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { getParticipantSession } from '@/lib/auth';
import { commentSchema } from '@/lib/validation';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getParticipantSession();
  if (!session) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = commentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  const dbSession = await prisma.sessions.findUnique({
    where: { id: session.sessionId },
  });
  if (!dbSession) {
    return NextResponse.json({ error: 'Session missing' }, { status: 404 });
  }

  if (dbSession.phase !== 'stage2') {
    return NextResponse.json({ error: 'Commenting disabled' }, { status: 403 });
  }

  const assignment = await prisma.article_assignments.findUnique({
    where: {
      participant_id_article_id: {
        participant_id: session.participantId,
        article_id: id,
      },
    },
    include: {
      article: true,
    },
  });

  if (!assignment || assignment.article.stage_num !== 2) {
    return NextResponse.json({ error: 'Article not available' }, { status: 404 });
  }

  try {
    const comment = await prisma.comments.create({
      data: {
        session_id: dbSession.id,
        stage_num: assignment.article.stage_num,
        article_id: id,
        participant_id: session.participantId,
        variant_id: assignment.variant_id,
        parent_comment_id: parsed.data.parentCommentId ?? null,
        body_md: parsed.data.body,
      },
    });

    return NextResponse.json({ ok: true, id: comment.id });
  } catch (error) {
    console.error(
      '[comments] comment create failed',
      JSON.stringify({
        articleId: id,
        participantId: session.participantId,
        stage: assignment?.article.stage_num ?? dbSession.phase,
      }),
      error
    );
    return NextResponse.json(
      { error: 'Unable to post comment' },
      { status: 500 }
    );
  }
}
