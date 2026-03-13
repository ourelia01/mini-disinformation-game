import { prisma } from '@/lib/db';

export async function getAdminSessionDetail(id: string) {
  if (!id) {
    return null;
  }

  const session = await prisma.sessions.findUnique({
    where: { id },
  });
  if (!session) {
    return null;
  }

  const [participants, articles, assignments, comments, phases] = await Promise.all([
    prisma.participants.findMany({
      where: { session_id: id },
      orderBy: { created_at: 'asc' },
    }),
    prisma.articles.findMany({
      orderBy: { stage_num: 'asc' },
      include: { variants: true },
    }),
    prisma.article_assignments.findMany({
      where: { session_id: id },
      include: {
        article: true,
        variant: true,
      },
    }),
    prisma.comments.findMany({
      where: { session_id: id },
      orderBy: { created_at: 'desc' },
      take: 60,
      include: {
        participant: { select: { full_name: true, anonymized_label: true } },
        article: { select: { title: true, stage_num: true } },
      },
    }),
    prisma.session_phase_events.findMany({
      where: { session_id: id },
      orderBy: { opened_at: 'asc' },
    }),
  ]);

  const assignmentMap = new Map<string, Array<{ articleId: string; title: string; stage: number; variant: string }>>();
  for (const assignment of assignments) {
    if (!assignmentMap.has(assignment.participant_id)) {
      assignmentMap.set(assignment.participant_id, []);
    }
    assignmentMap.get(assignment.participant_id)?.push({
      articleId: assignment.article_id,
      title: assignment.article.title,
      stage: assignment.article.stage_num,
      variant: assignment.variant.variant,
    });
  }

  const stageOneDefaultEntries = articles
    .filter((article) => article.stage_num === 1)
    .map((article) => ({
      articleId: article.id,
      title: article.title,
      stage: article.stage_num,
      variant: 'baseline',
    }));

  return {
    session: {
      id: session.id,
      name: session.name,
      joinCode: session.join_code,
      phase: session.phase,
      status: session.status,
      contextBlurb: session.context_blurb,
      lastUpdated: (session.last_updated_at ?? session.updated_at).toISOString(),
    },
    participants: participants.map((participant) => ({
      id: participant.id,
      fullName: participant.full_name,
      anonymizedLabel: participant.anonymized_label,
      assignments: [
        ...stageOneDefaultEntries,
        ...(assignmentMap.get(participant.id) ?? []),
      ],
    })),
    articles: articles.map((article) => ({
      id: article.id,
      title: article.title,
      stage: article.stage_num,
      slug: article.slug,
      task: article.task,
      bodyMd: article.body_md,
      variants: article.variants.map((variant) => ({
        id: variant.id,
        key: variant.variant,
        title: variant.title,
        description: variant.description,
      })),
    })),
    latestComments: comments.map((comment) => ({
      id: comment.id,
      participantId: comment.participant_id,
      anonymizedLabel: comment.participant?.anonymized_label ?? 'Anonymous',
      realName: comment.participant?.full_name ?? null,
      stage: comment.article.stage_num,
      createdAt: comment.created_at.toISOString(),
      articleTitle: comment.article.title,
      body: comment.deleted_at ? null : comment.body_md,
    })),
    phases: phases.map((phase) => ({
      phase: phase.phase,
      openedAt: phase.opened_at?.toISOString() ?? null,
      closedAt: phase.closed_at?.toISOString() ?? null,
    })),
  };
}

export async function getLiveCommentActivity(sessionId: string) {
  if (!sessionId) {
    return null;
  }

  const session = await prisma.sessions.findUnique({
    where: { id: sessionId },
    select: { created_at: true },
  });
  if (!session) {
    return null;
  }

  const [assignments, commentRows] = await Promise.all([
    prisma.article_assignments.findMany({
      where: { session_id: sessionId },
      select: {
        participant_id: true,
        article_id: true,
        variant: {
          select: {
            variant: true,
            article: { select: { title: true } },
          },
        },
      },
    }),
    prisma.comments.findMany({
      where: { session_id: sessionId },
      select: {
        article_id: true,
        participant_id: true,
        variant_id: true,
        article: { select: { title: true, stage_num: true } },
        variant: { select: { variant: true } },
      },
      orderBy: { created_at: 'asc' },
    }),
  ]);

  const assignmentMap = new Map<string, { variantKey: string; articleTitle: string }>();
  const baseCounts = new Map<
    string,
    { articleId: string; articleTitle: string; variantKey: string; count: number }
  >();

  for (const assignment of assignments) {
    const variantKey = assignment.variant.variant;
    const articleTitle = assignment.variant.article.title;
    assignmentMap.set(`${assignment.participant_id}:${assignment.article_id}`, {
      variantKey,
      articleTitle,
    });
    const pairKey = `${assignment.article_id}:${variantKey}`;
    if (!baseCounts.has(pairKey)) {
      baseCounts.set(pairKey, {
        articleId: assignment.article_id,
        articleTitle,
        variantKey,
        count: 0,
      });
    }
  }

  for (const comment of commentRows) {
    const mapping = assignmentMap.get(`${comment.participant_id}:${comment.article_id}`);
    const variantKey =
      comment.variant?.variant ?? mapping?.variantKey ?? (comment.article.stage_num === 1 ? 'baseline' : 'unknown');
    const articleTitle = mapping?.articleTitle ?? comment.article.title;
    const pairKey = `${comment.article_id}:${variantKey}`;
    if (!baseCounts.has(pairKey)) {
      baseCounts.set(pairKey, {
        articleId: comment.article_id,
        articleTitle,
        variantKey,
        count: 0,
      });
    }
    baseCounts.get(pairKey)!.count += 1;
  }

  const variantCounts = Array.from(baseCounts.values()).sort((a, b) => {
    if (a.articleTitle === b.articleTitle) {
      return a.variantKey.localeCompare(b.variantKey);
    }
    return a.articleTitle.localeCompare(b.articleTitle);
  });

  return {
    windowStart: session.created_at.toISOString(),
    windowEnd: new Date().toISOString(),
    variantCounts,
  };
}
