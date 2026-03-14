import type { APIRequestContext } from '@playwright/test';

const DEFAULT_JOIN_CODE = 'LEAN42';

export async function ensureAdminLogin(request: APIRequestContext, passcode?: string) {
  const secret = passcode ?? process.env.ADMIN_PASSCODE ?? 'changeme';
  const response = await request.post('/api/admin/login', {
    data: { passcode: secret },
  });
  if (!response.ok()) {
    throw new Error(`Admin login failed with status ${response.status()}`);
  }
}

export type SessionSummary = {
  id: string;
  name: string;
  joinCode: string;
  phase: string;
};

export async function fetchSessions(request: APIRequestContext) {
  const response = await request.get('/api/admin/sessions');
  if (!response.ok()) {
    throw new Error(`Failed to load sessions (${response.status()})`);
  }
  const json = (await response.json()) as { sessions: SessionSummary[] };
  return json.sessions;
}

export async function getSessionByJoinCode(request: APIRequestContext, joinCode = DEFAULT_JOIN_CODE) {
  const sessions = await fetchSessions(request);
  const session = sessions.find((item) => item.joinCode === joinCode);
  if (!session) {
    throw new Error(`Session with join code ${joinCode} not found`);
  }
  return session;
}

export async function setSessionPhase(request: APIRequestContext, sessionId: string, phase: string) {
  const response = await request.post(`/api/admin/sessions/${sessionId}/stage`, {
    data: { action: 'set', phase },
  });
  if (!response.ok()) {
    throw new Error(`Unable to set phase: ${response.status()}`);
  }
}

export async function assignStageTwo(request: APIRequestContext, sessionId: string) {
  const response = await request.post(`/api/admin/sessions/${sessionId}/assign-stage2`);
  if (!response.ok()) {
    throw new Error(`Unable to assign Stage 2 groups (${response.status()})`);
  }
}

export async function resetSession(request: APIRequestContext, sessionId: string) {
  const response = await request.post(`/api/admin/sessions/${sessionId}/reset`);
  if (!response.ok()) {
    throw new Error(`Unable to reset session (${response.status()})`);
  }
}

export async function createSession(request: APIRequestContext, name: string, joinCode: string) {
  const response = await request.post('/api/admin/sessions', {
    data: { name, joinCode },
  });
  if (!response.ok()) {
    throw new Error(`Failed to create session (${response.status()})`);
  }
  return (await response.json()) as { id: string };
}
