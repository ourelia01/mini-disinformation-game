import { test, expect } from '@playwright/test';
import { resetDatabase } from './utils/reset-db';
import { assignStageTwo, ensureAdminLogin, getSessionByJoinCode, setSessionPhase } from './utils/admin-api';

test.describe.configure({ mode: 'serial' });

test.describe('Participant journey', () => {
  let sessionId: string;

  test.beforeEach(async ({ request }) => {
    await resetDatabase();
    await ensureAdminLogin(request);
    const session = await getSessionByJoinCode(request);
    sessionId = session.id;
  });

  test('participant reads both stages, comments, votes, and views results', async ({ page, request }) => {
    const participantName = `Playwright Analyst ${Date.now()}`;
    await page.goto('/join');
    await page.getByLabel('Join code').fill('LEAN42');
    await page.getByLabel('Name on attendance list').fill(participantName);
    await page.getByRole('button', { name: 'Join session' }).click();
    await expect(page).toHaveURL(/\/session$/);
    await expect(page.getByRole('heading', { name: 'Lean Disinfo Demo' })).toBeVisible();

    await page.getByRole('link', { name: /Enter Stage/ }).click();
    await page.waitForURL(/\/(articles|article)\//);
    if ((await page.url()).endsWith('/articles')) {
      const stageOneCard = page.getByRole('link', { name: /Stage 1/ }).first();
      await expect(stageOneCard).toBeVisible();
      await stageOneCard.click();
      await expect(page).toHaveURL(/\/article\//);
    } else {
      await expect(page).toHaveURL(/\/article\//);
    }
    await expect(page.getByText('Commenting opens once Stage 2 begins.')).toBeVisible();

    await assignStageTwo(request, sessionId);
    await setSessionPhase(request, sessionId, 'stage2');

    await page.waitForURL(/\/articles$/, { timeout: 15_000 });
    const stageTwoCard = page.locator('a').filter({ hasText: 'Stage 2' }).first();
    await expect(stageTwoCard).toBeVisible();
    await stageTwoCard.click();
    await page.waitForURL(/\/article\//);
    const commentBox = page.getByPlaceholder('Write a new comment');
    await expect(commentBox).toBeEditable();
    const comment = `Playwright observation ${Date.now()}`;
    await commentBox.fill(comment);
    await page.getByRole('button', { name: 'Post comment' }).click();
    await expect(page.getByText(comment)).toBeVisible();

    await setSessionPhase(request, sessionId, 'voting');
    await page.waitForURL(/\/voting$/, { timeout: 10_000 });

    await page.getByRole('radio', { name: 'Variant A' }).check();
    await page.getByRole('radio', { name: 'Strongly agree' }).first().check();
    await page.getByRole('button', { name: 'Submit vote' }).click();
    await expect(page.getByText('Saved · you can revise until results.')).toBeVisible();

    await setSessionPhase(request, sessionId, 'results');
    const viewResultsButton = page.getByRole('link', { name: 'View results' });
    await expect(viewResultsButton).toBeVisible({ timeout: 10_000 });
    await viewResultsButton.click();
    await page.waitForURL(/\/results$/);
    await expect(page.getByRole('heading', { name: 'Voting tallies' })).toBeVisible();
    await expect(page.locator('text=Variant A').first()).toBeVisible();
    await expect(page.locator('text=Variant B').first()).toBeVisible();
  });
});
