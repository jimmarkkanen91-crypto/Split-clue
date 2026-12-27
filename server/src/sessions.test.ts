import { describe, expect, it } from 'vitest';
import { SessionStore } from './sessions.js';

function counterTokens() {
  let next = 0;
  return () => `token-${++next}`;
}

describe('SessionStore', () => {
  it('finds the player for a token', () => {
    const sessions = new SessionStore(counterTokens());

    const token = sessions.create('p1');

    expect(sessions.playerFor(token)).toBe('p1');
  });

  it('creates random, hard to guess tokens by default', () => {
    const sessions = new SessionStore();

    const first = sessions.create('p1');
    const second = sessions.create('p2');

    expect(first).not.toBe(second);
    expect(first.length).toBeGreaterThanOrEqual(40);
  });

  it('makes the old token stop working when a new one is created', () => {
    const sessions = new SessionStore(counterTokens());
    const oldToken = sessions.create('p1');

    const newToken = sessions.create('p1');

    expect(sessions.playerFor(oldToken)).toBeUndefined();
    expect(sessions.playerFor(newToken)).toBe('p1');
    expect(sessions.size).toBe(1);
  });

  it('forgets the player after remove', () => {
    const sessions = new SessionStore(counterTokens());
    const token = sessions.create('p1');

    sessions.remove('p1');

    expect(sessions.playerFor(token)).toBeUndefined();
    expect(sessions.size).toBe(0);
  });

  it.each([undefined, null, 42, {}, 'unknown', 'x'.repeat(500)])(
    'returns undefined for %j',
    (token) => {
      const sessions = new SessionStore(counterTokens());
      sessions.create('p1');

      expect(sessions.playerFor(token)).toBeUndefined();
    },
  );

  it('does not accept the player id as a token', () => {
    const sessions = new SessionStore(counterTokens());
    sessions.create('p1');

    expect(sessions.playerFor('p1')).toBeUndefined();
  });
});
