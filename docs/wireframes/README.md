# Wireframes

Low-fidelity wireframes of the five main views on a phone (360 × 720). Grey boxes and placeholder
content only. Colours, fonts and exact spacing are left to the real app.

**Note:** these wireframes were drawn after the views were built. They document the layout of
the finished app and were not used to plan it.

| File                         | View                                                                   |
| ---------------------------- | ---------------------------------------------------------------------- |
| [1-start.svg](1-start.svg)   | Start page: nickname, join with room code, create a room, how to play  |
| [2-lobby.svg](2-lobby.svg)   | Lobby (host): room code, players and their state, game settings, start |
| [3-round.svg](3-round.svg)   | Round: question, timer, the player's own clues, team answer, team list |
| [4-result.svg](4-result.svg) | Round result (host): right or wrong, answers, points, next round       |
| [5-final.svg](5-final.svg)   | Final score: total, round-by-round table, back to lobby                |

The italic grey notes on each wireframe describe behaviour that a static picture cannot show,
for example what other players see or how screen readers hear the timer.

## Use in Figma

Drag the SVG files into a Figma file, or copy the file contents and paste them onto the canvas.
Figma turns them into editable frames, rectangles and text layers.

## Design tokens

The colours, spacing and corner radius used in the app are CSS custom properties at the top of
[`client/src/index.css`](../../client/src/index.css), for example `--color-primary`,
`--color-error`, `--space` and `--radius`.
