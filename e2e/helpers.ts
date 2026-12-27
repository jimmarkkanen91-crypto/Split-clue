import AxeBuilder from '@axe-core/playwright';
import {
  expect,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
} from '@playwright/test';

/** WCAG 2.2 level A and AA, the target in the project plan. */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Fails with a readable list of rule ids if axe finds any WCAG problem on the page. */
export async function expectAccessible(page: Page, view: string) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const problems = results.violations.map(
    (violation) => `${violation.id}: ${violation.help} (${violation.nodes.length} elements)`,
  );
  expect(problems, `Accessibility problems on ${view}`).toEqual([]);
}

export interface Player {
  context: BrowserContext;
  page: Page;
}

/** The narrowest screen WCAG reflow asks for, the same as 1280 px at 400% zoom. */
export const SMALL_PHONE: BrowserContextOptions = {
  viewport: { width: 320, height: 640 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
};

/** Fails if the page is wider than the screen, so the user would have to scroll sideways. */
export async function expectNoSidewaysScroll(page: Page, view: string) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `${view} is wider than the screen`).toBeLessThanOrEqual(clientWidth);
}

/** A separate browser context is like a separate device: own tab, own session storage. */
export async function openPlayer(
  browser: Browser,
  options: BrowserContextOptions = {},
): Promise<Player> {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('.status--connected')).toBeVisible();
  return { context, page };
}

export async function createRoom(page: Page, nickname: string): Promise<string> {
  await page.getByLabel('Nickname').fill(nickname);
  await page.getByRole('button', { name: 'Create a new room' }).click();
  const code = page.locator('.room-code [aria-hidden="true"]');
  await expect(code).toHaveText(/^[A-Z2-9]{5}$/);
  return ((await code.textContent()) ?? '').trim();
}

export async function joinRoom(page: Page, code: string, nickname: string) {
  await page.getByLabel('Nickname').fill(nickname);
  await page.getByLabel('Room code').fill(code);
  await page.getByRole('button', { name: 'Join room' }).click();
  await expect(page.getByRole('heading', { name: 'Lobby' })).toBeVisible();
}

export async function readClues(page: Page): Promise<string[]> {
  const clues = page.locator('.fragments li');
  await expect(clues.first()).toBeVisible();
  return clues.allTextContents();
}
