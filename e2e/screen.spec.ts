import { expect, test } from '@playwright/test';
import { expectAccessible, openPlayer, readClues, type Player } from './helpers';

const ROUNDS = 3;
const PROJECTOR = { viewport: { width: 1280, height: 800 } };

test('a big screen runs a game without ever showing the clues', async ({ browser }) => {
  const screen = await openPlayer(browser, PROJECTOR);
  await screen.page.getByRole('button', { name: 'Create a room for a big screen' }).click();
  await expect(screen.page.getByRole('heading', { name: 'Join the game' })).toBeVisible();
  await expect(screen.page.getByRole('img', { name: /QR code/ })).toBeVisible();
  const code = (
    (await screen.page.locator('.screen-code [aria-hidden="true"]').textContent()) ?? ''
  ).trim();
  expect(code).toMatch(/^[A-Z2-9]{5}$/);

  // Players follow the QR code link, which fills in the room code for them.
  const players: Player[] = [];
  for (const nickname of ['Sara', 'Omar']) {
    const player = await openPlayer(browser);
    await player.page.goto(`/?code=${code}`);
    await expect(player.page.getByLabel('Room code')).toHaveValue(code);
    await player.page.getByLabel('Nickname').fill(nickname);
    await player.page.getByRole('button', { name: 'Join room' }).click();
    await expect(player.page.getByRole('heading', { name: 'Lobby' })).toBeVisible();
    players.push(player);
  }
  await expect(screen.page.locator('.player')).toHaveCount(2);

  // The screen is the host. Players cannot start the game or change the settings.
  for (const { page } of players) {
    await expect(page.getByRole('button', { name: 'Start game' })).toHaveCount(0);
    await expect(page.getByLabel('Rounds')).toHaveCount(0);
  }

  await screen.page.getByLabel('Rounds').selectOption(String(ROUNDS));
  await screen.page.getByLabel('Time per round').selectOption('off');
  await expect(players[0].page.locator('.settings dd').nth(2)).toHaveText('No timer');
  await expectAccessible(screen.page, 'the big screen lobby');

  for (const { page } of players) {
    await page.getByRole('button', { name: 'Mark me as ready' }).click();
  }
  await screen.page.getByRole('button', { name: 'Start game' }).click();

  for (let round = 1; round <= ROUNDS; round++) {
    const heading = `Round ${round} of ${ROUNDS}`;
    await expect(screen.page.getByRole('heading', { name: heading })).toBeVisible();

    // Two players share all six clues. None of them may appear on the big screen.
    const clues = (await Promise.all(players.map(({ page }) => readClues(page)))).flat();
    expect(clues).toHaveLength(6);
    const screenText = await screen.page.locator('main').innerText();
    for (const clue of clues) expect(screenText).not.toContain(clue);

    if (round === 1) await expectAccessible(screen.page, 'a round on the big screen');

    await players[0].page.getByLabel('Team answer').fill('Not the answer');
    await players[0].page.getByRole('button', { name: 'Send team answer' }).click();
    await expect(screen.page.getByText('Correct answer', { exact: true })).toBeVisible();
    // Players are told to wait: only the screen moves the game on.
    await expect(players[1].page.getByText('Waiting for the host to continue…')).toBeVisible();

    if (round === 1) await expectAccessible(screen.page, 'a result on the big screen');

    const next = round < ROUNDS ? 'Next round' : 'See final score';
    await screen.page.getByRole('button', { name: next }).click();
  }

  await expect(screen.page.getByRole('heading', { name: 'Game over' })).toBeVisible();
  await expect(screen.page.getByRole('row')).toHaveCount(ROUNDS + 1);
  await expectAccessible(screen.page, 'the final score on the big screen');

  await screen.page.getByRole('button', { name: 'Back to lobby' }).click();
  for (const { page } of players) {
    await expect(page.getByRole('heading', { name: 'Lobby' })).toBeVisible();
  }

  await Promise.all([screen, ...players].map(({ context }) => context.close()));
});
