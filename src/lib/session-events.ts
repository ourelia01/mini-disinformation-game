import { EventEmitter } from 'node:events';
import { prisma } from '@/lib/db';

export type SessionUpdateReason = 'phase-change' | 'reset' | 'assignments' | 'votes' | 'snapshot';

export type SessionUpdatePayload = {
  sessionId: string;
  lastUpdated: string;
  reason: SessionUpdateReason;
  phase?: string;
  message?: string;
};

const emitter = new EventEmitter();
emitter.setMaxListeners(0);

export function emitSessionUpdate(payload: SessionUpdatePayload) {
  emitter.emit(payload.sessionId, payload);
}

export function subscribeToSessionUpdates(
  sessionId: string,
  handler: (payload: SessionUpdatePayload) => void
) {
  emitter.on(sessionId, handler);
  return () => emitter.off(sessionId, handler);
}

export function formatPhaseMessage(phase: string) {
  switch (phase) {
    case 'intro':
      return 'Session returned to Intro';
    case 'stage1':
      return 'Session moved to Stage 1';
    case 'stage2':
      return 'Session moved to Stage 2';
    case 'voting':
      return 'Session opened Voting';
    case 'results':
      return 'Session revealed Results';
    default:
      return 'Session updated';
  }
}

export async function touchSessionLastUpdated(sessionId: string, timestamp = new Date()) {
  await prisma.sessions.update({
    where: { id: sessionId },
    data: { last_updated_at: timestamp },
  });
}
