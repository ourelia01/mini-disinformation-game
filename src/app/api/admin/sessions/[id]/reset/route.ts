import { NextResponse, type NextRequest } from 'next/server';
import { isAdminAuthed } from '@/lib/auth';
import { resetSessionToIntro } from '@/lib/assignments';
import { emitSessionUpdate, formatPhaseMessage } from '@/lib/session-events';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const summary = await resetSessionToIntro({ sessionId: id });
    emitSessionUpdate({
      sessionId: id,
      reason: 'reset',
      phase: 'intro',
      lastUpdated: summary.lastUpdatedAt.toISOString(),
      message: formatPhaseMessage('intro'),
    });
    return NextResponse.json({
      ok: true,
      lastUpdated: summary.lastUpdatedAt.toISOString(),
      cleared: summary.cleared,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to reset session' },
      { status: 400 }
    );
  }
}
