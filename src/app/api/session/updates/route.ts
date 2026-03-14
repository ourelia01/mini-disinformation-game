import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { getParticipantSession } from '@/lib/auth';
import { formatPhaseMessage } from '@/lib/session-events';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const session = await getParticipantSession();
  if (!session) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const dbSession = await prisma.sessions.findUnique({
    where: { id: session.sessionId },
    select: { phase: true, last_updated_at: true },
  });
  if (!dbSession) {
    return NextResponse.json({ error: 'Session missing' }, { status: 404 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let lastSentPhase = dbSession.phase;
      let lastSentAt = (dbSession.last_updated_at ?? new Date()).toISOString();

      const sendPayload = (payload: {
        sessionId: string;
        reason: string;
        phase: string | null;
        lastUpdated: string;
        message?: string;
      }) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      sendPayload({
        sessionId: session.sessionId,
        reason: 'snapshot',
        phase: dbSession.phase,
        lastUpdated: lastSentAt,
      });

      const poll = async () => {
        if (closed) return;
        try {
          const latest = await prisma.sessions.findUnique({
            where: { id: session.sessionId },
            select: { phase: true, last_updated_at: true },
          });
          if (!latest) {
            controller.enqueue(encoder.encode('event: close\ndata: session-missing\n\n'));
            close();
            return;
          }
          const latestTimestamp = (latest.last_updated_at ?? new Date()).toISOString();
          if (latestTimestamp !== lastSentAt) {
            const phaseChanged = latest.phase !== lastSentPhase;
            lastSentPhase = latest.phase;
            lastSentAt = latestTimestamp;
            sendPayload({
              sessionId: session.sessionId,
              reason: phaseChanged ? 'phase-change' : 'snapshot',
              phase: latest.phase,
              lastUpdated: latestTimestamp,
              message: phaseChanged ? formatPhaseMessage(latest.phase) : undefined,
            });
          }
        } catch (error) {
          if (process.env.NODE_ENV !== 'production') {
            console.error('Session updates poll failed', error);
          }
        }
      };

      let pollTimer: NodeJS.Timeout | null = null;
      const schedulePoll = () => {
        pollTimer = setTimeout(async () => {
          await poll();
          if (!closed) {
            schedulePoll();
          }
        }, 2500);
      };
      schedulePoll();

      const heartbeat = setInterval(() => {
        controller.enqueue(encoder.encode('event: ping\ndata: keep-alive\n\n'));
      }, 25000);

      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        if (pollTimer) {
          clearTimeout(pollTimer);
        }
        try {
          controller.close();
        } catch {
          // no-op
        }
        request.signal.removeEventListener('abort', close);
      };

      request.signal.addEventListener('abort', close);
    },
    cancel() {
      // handled via abort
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
