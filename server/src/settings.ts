import { ROUND_CHOICES, SECONDS_CHOICES, type GameSettings } from './events.js';
import { DEFAULT_ROUNDS, DEFAULT_ROUND_SECONDS } from './game/game.js';

export const DEFAULT_SETTINGS: GameSettings = {
  packId: 'general',
  rounds: DEFAULT_ROUNDS,
  roundSeconds: DEFAULT_ROUND_SECONDS,
};

const isOneOf = (choices: readonly number[], value: unknown): value is number =>
  typeof value === 'number' && choices.includes(value);

/**
 * Applies a settings change from the host on top of the current settings.
 * Returns null if any field is invalid, so a bad request changes nothing.
 */
export function parseSettings(
  raw: unknown,
  current: GameSettings,
  packIds: ReadonlySet<string>,
): GameSettings | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const next = { ...current };

  if ('packId' in input) {
    if (typeof input.packId !== 'string' || !packIds.has(input.packId)) return null;
    next.packId = input.packId;
  }
  if ('rounds' in input) {
    if (!isOneOf(ROUND_CHOICES, input.rounds)) return null;
    next.rounds = input.rounds;
  }
  if ('roundSeconds' in input) {
    const seconds = input.roundSeconds;
    if (seconds !== null && !isOneOf(SECONDS_CHOICES, seconds)) return null;
    next.roundSeconds = seconds;
  }

  return next;
}
