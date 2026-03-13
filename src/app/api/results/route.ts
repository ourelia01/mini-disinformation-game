import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getParticipantSession } from '@/lib/auth';
import { getSessionVotingTallies } from '@/lib/voting';

export async function GET() {
  const session = await getParticipantSession();
  if (!session) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const dbSession = await prisma.sessions.findUnique({ where: { id: session.sessionId } });
  if (!dbSession) {
    return NextResponse.json({ error: 'Session missing' }, { status: 404 });
  }

  if (dbSession.phase !== 'results') {
    return NextResponse.json({ error: 'Results not available yet' }, { status: 403 });
  }

  const lastUpdated = (
    (dbSession as { last_updated_at?: Date | null }).last_updated_at ?? dbSession.updated_at
  ).toISOString();

  const [articles, tallies] = await Promise.all([
    prisma.articles.findMany({
      orderBy: { stage_num: 'asc' },
      include: { variants: true },
    }),
    getSessionVotingTallies(session.sessionId),
  ]);

  return NextResponse.json({
    phase: dbSession.phase,
    lastUpdated,
    articles: articles.map((article) => {
      const variants = article.variants.map((variant) => ({
        key: variant.variant as string,
        title: variant.title,
        description: variant.description,
        bodyMd: variant.body_md,
      }));
      if (article.stage_num === 1 && article.body_md) {
        variants.unshift({
          key: 'baseline',
          title: article.title,
          description: null,
          bodyMd: article.body_md,
        });
      }
      return {
        id: article.id,
        title: article.title,
        stage: article.stage_num,
        task: article.task,
        variants,
      };
    }),
    voting: {
      tallies,
    },
  });
}
