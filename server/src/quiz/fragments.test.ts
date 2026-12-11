import { describe, expect, it } from 'vitest';
import { assignFragments } from './fragments.js';

const fragments = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'];

describe('assignFragments', () => {
  it('gives each of 2 players half of the fragments', () => {
    const result = assignFragments(fragments, ['a', 'b']);

    expect(result.get('a')).toEqual(['f1', 'f3', 'f5']);
    expect(result.get('b')).toEqual(['f2', 'f4', 'f6']);
  });

  it('gives every player at least one fragment with 6 players', () => {
    const players = ['a', 'b', 'c', 'd', 'e', 'f'];

    const result = assignFragments(fragments, players);

    for (const player of players) expect(result.get(player)).toHaveLength(1);
  });

  it('spreads uneven counts as evenly as possible', () => {
    const result = assignFragments(fragments, ['a', 'b', 'c', 'd']);

    expect([...result.values()].map((list) => list.length)).toEqual([2, 2, 1, 1]);
  });

  it('hands out every fragment exactly once', () => {
    const result = assignFragments(fragments, ['a', 'b', 'c', 'd', 'e']);

    expect([...result.values()].flat().sort()).toEqual([...fragments].sort());
  });

  it('throws when there are no players', () => {
    expect(() => assignFragments(fragments, [])).toThrow();
  });
});
