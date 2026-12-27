import { expect, test } from '@playwright/test';
import {
  createRoom,
  expectAccessible,
  joinRoom,
  openPlayer,
  readClues,
  type Player,
} from './helpers';

const ROUNDS = 3;
const FRAGMENTS_PER_QUESTION = 6;

test('three players play a full game, and a reload keeps the clues', async ({ browser }) => {
  const sara = await openPlayer(browser);
  const omar = await openPlayer(browser);
  const linnea = await openPlayer(browser);
  const everyone: Player[] = [sara, omar, linnea];

  await expectAccessible(sara.page, 'the start page');

  // Lobby
  const code = await createRoom(sara.page, 'Sara');
  await joinRoom(omar.page, code, 'Omar');
  await joinRoom(linnea.page, code, 'Linnea');
  for (const { page } of everyone) await expect(page.locator('.player')).toHaveCount(3);

  // Host settings reach the other players
  await sara.page.getByLabel('Rounds').selectOption(String(ROUNDS));
  await expect(sara.page.getByLabel('Rounds')).toHaveValue(String(ROUNDS));
  await sara.page.getByLabel('Time per round').selectOption('off');
  await expect(sara.page.getByLabel('Time per round')).toHaveValue('off');
  const omarSettings = omar.page.locator('.settings dd');
  await expect(omarSettings.nth(1)).toHaveText(String(ROUNDS));
  await expect(omarSettings.nth(2)).toHaveText('No timer');

  await expectAccessible(sara.page, 'the lobby for the host');
  await expectAccessible(omar.page, 'the lobby for a player');

  for (const { page } of everyone) {
    await page.getByRole('button', { name: 'Mark me as ready' }).click();
  }
  await sara.page.getByRole('button', { name: 'Start game' }).click();

  for (let round = 1; round <= ROUNDS; round++) {
    const heading = `Round ${round} of ${ROUNDS}`;
    for (const { page } of everyone) {
      await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    }

    // Every player gets clues, nobody sees another player's clues, and together the team has
    // every clue of the question.
    const clues = await Promise.all(everyone.map(({ page }) => readClues(page)));
    for (const list of clues) expect(list.length).toBeGreaterThan(0);
    const allClues = clues.flat();
    expect(allClues).toHaveLength(FRAGMENTS_PER_QUESTION);
    expect(new Set(allClues).size).toBe(FRAGMENTS_PER_QUESTION);

    if (round === 1) {
      await expectAccessible(omar.page, 'a round');

      // A reload in the middle of a round brings the player back with the same clues.
      await linnea.page.reload();
      await expect(linnea.page.getByRole('heading', { name: heading })).toBeVisible();
      expect(await readClues(linnea.page)).toEqual(clues[2]);
    }

    await omar.page.getByLabel('Team answer').fill('Not the answer');
    await omar.page.getByRole('button', { name: 'Send team answer' }).click();
    for (const { page } of everyone) {
      await expect(page.getByText('Correct answer', { exact: true })).toBeVisible();
    }

    if (round === 1) await expectAccessible(sara.page, 'a round result');

    const next = round < ROUNDS ? 'Next round' : 'See final score';
    await sara.page.getByRole('button', { name: next }).click();
  }

  for (const { page } of everyone) {
    await expect(page.getByRole('heading', { name: 'Game over' })).toBeVisible();
  }
  // One header row plus one row per round.
  await expect(sara.page.getByRole('row')).toHaveCount(ROUNDS + 1);
  await expectAccessible(sara.page, 'the final score');

  await sara.page.getByRole('button', { name: 'Back to lobby' }).click();
  for (const { page } of everyone) {
    await expect(page.getByRole('heading', { name: 'Lobby' })).toBeVisible();
  }

  await Promise.all(everyone.map(({ context }) => context.close()));
});

test('joining with an unknown room code shows an error next to the field', async ({ browser }) => {
  const { context, page } = await openPlayer(browser);

  await page.getByLabel('Nickname').fill('Omar');
  await page.getByLabel('Room code').fill('ZZZZZ');
  await page.getByRole('button', { name: 'Join room' }).click();

  await expect(page.getByRole('alert')).toContainText('No room with that code');
  await expect(page.getByLabel('Room code')).toBeFocused();
  await expectAccessible(page, 'the start page with an error');

  await context.close();
});

test('the host can step through a setting with the arrow keys', async ({ browser }) => {
  const host = await openPlayer(browser);
  const guest = await openPlayer(browser);
  const code = await createRoom(host.page, 'Sara');
  await joinRoom(guest.page, code, 'Omar');

  const rounds = host.page.getByLabel('Rounds');
  await expect(rounds).toHaveValue('5');
  await rounds.focus();

  // Each arrow press changes the value. Focus must stay, or a keyboard user can only take one step.
  await host.page.keyboard.press('ArrowDown');
  await expect(rounds).toHaveValue('7');
  await expect(rounds).toBeFocused();
  await host.page.keyboard.press('ArrowDown');
  await expect(rounds).toHaveValue('10');
  await expect(rounds).toBeFocused();

  // The server accepted both steps and shared them with the other player.
  await expect(guest.page.locator('.settings dd').nth(1)).toHaveText('10');

  await Promise.all([host.context.close(), guest.context.close()]);
});

test('the skip link is the first thing reached with the keyboard', async ({ browser }) => {
  const { context, page } = await openPlayer(browser);

  await page.keyboard.press('Tab');

  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await context.close();
});
