import { test, expect } from '@playwright/test';
import { resetDatabase } from './utils/reset-db';
import { ensureAdminLogin } from './utils/admin-api';

test.describe.configure({ mode: 'serial' });

test.describe('API guards and validation', () => {
  test.beforeEach(async () => {
    await resetDatabase();
  });

  test('participant APIs enforce authentication and schema', async ({ request }) => {
    const noSessionArticles = await request.get('/api/articles');
    expect(noSessionArticles.status()).toBe(401);

    const badJoin = await request.post('/api/join', {
      data: { joinCode: 'INVALID', fullName: 'Playwright User' },
    });
    expect(badJoin.status()).toBe(404);

    const join = await request.post('/api/join', {
      data: { joinCode: 'LEAN42', fullName: 'Playwright User' },
    });
    expect(join.ok()).toBeTruthy();

    const articlesResponse = await request.get('/api/articles');
    expect(articlesResponse.ok()).toBeTruthy();
    const articlesJson = await articlesResponse.json();
    expect(Array.isArray(articlesJson.articles)).toBeTruthy();
    expect(articlesJson.articles.length).toBeGreaterThan(0);
  });

  test('admin APIs require passcode', async ({ request }) => {
    const unauthSessions = await request.get('/api/admin/sessions');
    expect(unauthSessions.status()).toBe(401);

    await ensureAdminLogin(request);
    const authedSessions = await request.get('/api/admin/sessions');
    expect(authedSessions.ok()).toBeTruthy();
    const data = await authedSessions.json();
    expect(data.sessions.some((session: { joinCode: string }) => session.joinCode === 'LEAN42')).toBeTruthy();
  });
});
