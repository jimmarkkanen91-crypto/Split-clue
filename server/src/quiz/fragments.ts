/**
 * Deals the fragments out to the players like cards, in order.
 * With 6 fragments and 4 players, the first two players get 2 fragments and the others get 1.
 * Every player always gets at least one fragment as long as there are at least as many
 * fragments as players (guaranteed by pack validation: FRAGMENTS_PER_QUESTION >= MAX_PLAYERS).
 */
export function assignFragments(
  fragments: readonly string[],
  playerIds: readonly string[],
): Map<string, string[]> {
  if (playerIds.length === 0) throw new Error('Cannot assign fragments without players');

  const assigned = new Map<string, string[]>(playerIds.map((id) => [id, []]));
  fragments.forEach((fragment, index) => {
    assigned.get(playerIds[index % playerIds.length])!.push(fragment);
  });
  return assigned;
}
