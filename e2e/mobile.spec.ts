import { expect, test } from '@playwright/test';
import {
  SMALL_PHONE,
  createRoom,
  expectAccessible,
  expectNoSidewaysScroll,
  joinRoom,
  openPlayer,
  readClues,
} from './helpers';

const ROUNDS = 3;
// The longest answer the server accepts, with no spaces, so the browser cannot wrap it at a space.
const LONG_ANSWER = 'W'.repeat(100);

test('every view fits a 320 px wide phone without sideways scrolling', async ({ browser }) => {
  const host = await openPlayer(browser, SMALL_PHONE);
  const guest = await openPlayer(browser, SMALL_PHONE);
  const { page } = host;

  await expectNoSidewaysScroll(page, 'The start page');

  const code = await createRoom(page, 'Sixteen letters');
  await joinRoom(guest.page, code, 'Another player 2');
  await page.getByLabel('Rounds').selectOption(String(ROUNDS));
  await expect(page.getByLabel('Rounds')).toHaveValue(String(ROUNDS));
  await page.getByLabel('Time per round').selectOption('off');
  await expect(page.getByLabel('Time per round')).toHaveValue('off');

  await expectNoSidewaysScroll(page, 'The lobby for the host');
  await expectNoSidewaysScroll(guest.page, 'The lobby for a player');

  // Tap instead of click, like on a real phone.
  await page.getByRole('button', { name: 'Mark me as ready' }).tap();
  await guest.page.getByRole('button', { name: 'Mark me as ready' }).tap();
  await page.getByRole('button', { name: 'Start game' }).tap();

  for (let round = 1; round <= ROUNDS; round++) {
    await expect(page.getByRole('heading', { name: `Round ${round} of ${ROUNDS}` })).toBeVisible();
    await readClues(page);
    if (round === 1) await expectNoSidewaysScroll(page, 'A round');

    await page.getByLabel('Team answer').fill(round === 1 ? LONG_ANSWER : 'Short');
    await page.getByRole('button', { name: 'Send team answer' }).tap();
    await expect(page.getByText('Correct answer', { exact: true })).toBeVisible();
    if (round === 1) {
      await expectNoSidewaysScroll(page, 'A round result with a very long answer');
      await expectNoSidewaysScroll(guest.page, 'A round result for a player');
    }

    const next = round < ROUNDS ? 'Next round' : 'See final score';
    await page.getByRole('button', { name: next }).tap();
  }

  await expect(page.getByRole('heading', { name: 'Game over' })).toBeVisible();
  await expectNoSidewaysScroll(page, 'The final score');
  await expectAccessible(page, 'the final score on a phone');

  await Promise.all([host.context.close(), guest.context.close()]);
});
