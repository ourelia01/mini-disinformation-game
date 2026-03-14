import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { isAdminAuthed } from '@/lib/auth';
import { assignStageTwoVariants } from '@/lib/assignments';
import { emitSessionUpdate } from '@/lib/session-events';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const allocation = await assignStageTwoVariants({ sessionId: id });
    const now = new Date();
    await prisma.sessions.update({
      where: { id },
      data: { last_updated_at: now },
    });
    emitSessionUpdate({
      sessionId: id,
      reason: 'assignments',
      lastUpdated: now.toISOString(),
      message: 'Stage 2 assignments refreshed',
    });
    return NextResponse.json({ ok: true, allocation, lastUpdated: now.toISOString() });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to assign Stage 2 groups' },
      { status: 400 }
    );
  }
}
