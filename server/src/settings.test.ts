import { describe, expect, it } from 'vitest';
import type { GameSettings } from './events.js';
import { DEFAULT_SETTINGS, parseSettings } from './settings.js';

const packIds = new Set(['general', 'science']);
const current: GameSettings = { packId: 'general', rounds: 5, roundSeconds: 90 };

describe('DEFAULT_SETTINGS', () => {
  it('is itself a valid setting', () => {
    expect(parseSettings(DEFAULT_SETTINGS, current, packIds)).toEqual(DEFAULT_SETTINGS);
  });
});

describe('parseSettings', () => {
  it('changes only the fields that are sent', () => {
    expect(parseSettings({ rounds: 3 }, current, packIds)).toEqual({ ...current, rounds: 3 });
  });

  it('accepts all fields at once', () => {
    expect(
      parseSettings({ packId: 'science', rounds: 10, roundSeconds: 30 }, current, packIds),
    ).toEqual({
      packId: 'science',
      rounds: 10,
      roundSeconds: 30,
    });
  });

  it('turns the timer off with null', () => {
    expect(parseSettings({ roundSeconds: null }, current, packIds)?.roundSeconds).toBeNull();
  });

  it('returns the current settings for an empty change', () => {
    expect(parseSettings({}, current, packIds)).toEqual(current);
  });

  it('does not change the current settings object', () => {
    const before = { ...current };
    parseSettings({ rounds: 3 }, current, packIds);

    expect(current).toEqual(before);
  });

  it.each([
    ['an unknown pack', { packId: 'missing' }],
    ['a pack id that is not a string', { packId: 42 }],
    ['a round count that is not a choice', { rounds: 4 }],
    ['rounds as a string', { rounds: '5' }],
    ['negative rounds', { rounds: -5 }],
    ['seconds that are not a choice', { roundSeconds: 1 }],
    ['seconds as a string', { roundSeconds: '90' }],
    ['undefined seconds', { roundSeconds: undefined }],
  ])('rejects %s', (_label, change) => {
    expect(parseSettings(change, current, packIds)).toBeNull();
  });

  it('rejects the whole change if one field is invalid', () => {
    expect(parseSettings({ rounds: 3, roundSeconds: 7 }, current, packIds)).toBeNull();
  });

  it.each([null, undefined, 'rounds', 5, ['general']])('rejects non-object input %j', (raw) => {
    expect(parseSettings(raw, current, packIds)).toBeNull();
  });

  it('ignores unknown fields', () => {
    expect(parseSettings({ rounds: 3, admin: true }, current, packIds)).toEqual({
      ...current,
      rounds: 3,
    });
  });
});
