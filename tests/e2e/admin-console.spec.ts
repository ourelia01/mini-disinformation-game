import { test, expect } from '@playwright/test';
import { resetDatabase } from './utils/reset-db';
import { ensureAdminLogin, getSessionByJoinCode, setSessionPhase, assignStageTwo, createSession } from './utils/admin-api';

test.describe.configure({ mode: 'serial' });

test.describe('Admin console', () => {
  test.beforeEach(async () => {
    await resetDatabase();
  });

  test('login gate, session management, and phase controls', async ({ page, request }) => {
    await page.goto('/admin/login');
    await page.getByLabel('Passcode').fill('wrong-passcode');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Unauthorized')).toBeVisible();

    await page.getByLabel('Passcode').fill(process.env.ADMIN_PASSCODE ?? 'changeme');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Active sessions' })).toBeVisible();
    await expect(page.getByText('Lean Disinfo Demo')).toBeVisible();

    const newSessionName = `Playwright Drill ${Date.now()}`;
    await page.getByLabel('Session name').fill(newSessionName);
    await page.getByLabel('Join code').fill(`PW${Date.now().toString().slice(-4)}`);
    await page.getByRole('button', { name: 'Create session' }).click();
    await expect(page.getByText(newSessionName)).toBeVisible();

    await page.getByRole('link', { name: /Lean Disinfo Demo/ }).first().click();
    await page.waitForURL(/\/admin\/sessions\//);
    await expect(page.getByText('Session status')).toBeVisible();

    await ensureAdminLogin(request);
    const session = await getSessionByJoinCode(request);
    await assignStageTwo(request, session.id);
    await setSessionPhase(request, session.id, 'stage2');

    await expect(page.getByText('Session moved to Stage 2')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Phase: stage2')).toBeVisible();
    await expect(page.getByText('Live comment volume')).toBeVisible();
  });
});
