import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { isAdminAuthed } from '@/lib/auth';
import { setStageTwoAssignment } from '@/lib/assignments';
import { emitSessionUpdate } from '@/lib/session-events';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const participantId = body?.participantId as string | undefined;
  const articleId = body?.articleId as string | undefined;
  const variantKey = body?.variantKey as 'A' | 'B' | null | undefined;

  if (!participantId || !articleId) {
    return NextResponse.json({ error: 'Participant and article are required' }, { status: 400 });
  }

  try {
    await setStageTwoAssignment({
      sessionId: id,
      participantId,
      articleId,
      variantKey: variantKey ?? null,
    });
    const now = new Date();
    await prisma.sessions.update({
      where: { id },
      data: { last_updated_at: now },
    });
    emitSessionUpdate({
      sessionId: id,
      reason: 'assignments',
      lastUpdated: now.toISOString(),
      message: 'Participant assignment updated',
    });
    return NextResponse.json({ ok: true, lastUpdated: now.toISOString() });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to assign variant' },
      { status: 400 }
    );
  }
}
