import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { isAdminAuthed } from '@/lib/auth';
import { SessionUpdatePayload, subscribeToSessionUpdates } from '@/lib/session-events';

export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const session = await prisma.sessions.findUnique({
    where: { id },
    select: { id: true, phase: true, last_updated_at: true },
  });
  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const sendPayload = (payload: SessionUpdatePayload) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      sendPayload({
        sessionId: session.id,
        reason: 'snapshot',
        phase: session.phase,
        lastUpdated: (session.last_updated_at ?? new Date()).toISOString(),
      });

      const unsubscribe = subscribeToSessionUpdates(session.id, (payload) => {
        sendPayload(payload);
      });
      const heartbeat = setInterval(() => {
        controller.enqueue(encoder.encode('event: ping\ndata: keep-alive\n\n'));
      }, 25000);

      const close = () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // ignore
        }
        request.signal.removeEventListener('abort', close);
      };

      request.signal.addEventListener('abort', close);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      Connection: 'keep-alive',
      'Cache-Control': 'no-cache, no-transform',
    },
  });
}
