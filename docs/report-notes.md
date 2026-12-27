# Notes for the final report

Collected during the project, so the final report can describe what changed compared with the
project plan, and why. Add to this file as the project goes on.

## Deviations from the project plan

### Team answer: the first answer counts

- **Plan:** "Team answer logic (shared answer, host confirms or majority)".
- **Built:** the first answer that any player sends counts for the whole team and ends the round.
- **Why:** the team talks the answer through before anyone sends it, so a vote or a host
  confirmation adds a step without adding much. It also keeps the round flow simple to follow
  with a screen reader. A vote could be added later if user tests show that players send answers
  before the team agrees.

### Hosting: one service on Render instead of Vercel plus Render

- **Plan:** frontend on Vercel or Netlify, backend on Render or Railway.
- **Built:** one web service on Render. The Express server also delivers the built React client.
- **Why:** client and server share one address, so there is no CORS setup and no separate
  server URL in the client. Only one hosting account and one deploy to manage.
- **Trade-off:** the free plan stops the service after 15 minutes without visitors. The first
  visit after that takes about a minute, and open rooms are lost because they live in memory.
  Static files are served by Node instead of a CDN, which is fine at this scale.

## User tests

- **Who tested:** both rounds were done by the developer alone, playing as several players in
  separate browser sessions. No other people took part. This is a deviation from the plan, which
  said user tests with real people.
- **Finding:** during a game the room code was not shown anywhere, so a player who closed the tab
  could not get back in. Fixed by showing the room code under "Team" during the game, and by
  letting an offline player take their place back with the same code and nickname.
- **Round 1:** the game worked.
- **Round 2:** the full flow worked and no new problems came up.
- **Limitation:** the tests show that the flow works, but not how new players understand it.
- Tasks used in both rounds: A) create a room and invite others, B) play one round, C) join again
  after closing the tab.

## Accessibility findings from manual testing

- **Screen reader (NVDA):** round start, time warnings and results were read as intended.
- **Keyboard:** one problem was found and fixed, described below.

Automated checks (axe) found no problems, but a manual keyboard test did:

- **Problem:** in the lobby, the host could only change "Rounds" or "Time per round" one step
  with the arrow keys. After one press, focus left the list.
- **Cause:** each change is sent to the server, and the list was disabled while waiting for the
  answer. A disabled element loses keyboard focus.
- **Fix:** the lists are never disabled. The new choice is shown at once, and goes back to the
  server's value only if the server rejects it.
- **Test:** an end-to-end test now presses the down arrow twice and checks that focus stays and
  that both steps reach the other player. It failed on the old code and passes on the new.
- **Lesson:** axe checks markup and contrast, but cannot tell how focus behaves while you use the
  page. Manual keyboard testing is still needed.

## Dependency security (npm audit)

- **Before:** 23 known vulnerabilities (3 critical, 7 high, 11 moderate, 2 low).
- **Fixed:** updated to patched versions without changing major versions: `express` 4.22.3,
  `vite` 5.4.21, `vitest` 2.1.9, `tsx` 4.23.16, `eslint` 9.39.5, `typescript-eslint` 8.77.0 and
  `@playwright/test` 1.66.1. `npm audit fix` then updated indirect packages such as `ws`.
- **Result for the running app:** `npm audit --omit=dev` reports **0 vulnerabilities**. That
  covers everything that runs on Render and reaches players, including the denial-of-service
  issues in `express`, `body-parser`, `qs`, `path-to-regexp` and `ws`.
- **Left on purpose:** 7 issues in the development tools `vitest`, `vite` and `tinypool`
  (3 critical, 4 moderate). They only matter on a developer machine: the critical ones need the
  Vite dev server to be reachable from the network, or the Vitest UI or API server to be running
  while you visit a malicious site. This project uses neither. The fixes need new major versions
  (Vitest 5 and Vite 8), which can change configuration and behaviour, so they are left for a
  separate update after the course rather than mixed into the last weeks.
- `npm audit fix --force` was **not** used, because it installs those major versions without
  review.

## Extra scope: big screen mode

- **Not in the plan.** Added at the end, after the planned work was done, because the core game
  turned out smaller than six weeks of work. It was first suggested in sprint 1 and postponed.
- **What it is:** a teacher creates a room for a big screen. The screen shows the room code and a
  QR code, runs the game and shows the question, timer and results. Everyone plays on their own
  phone. The screen never gets the clues, so it can be shown on a projector.
- **Why it fits:** it serves the persona Sara (primary school teacher) directly, and it needs no
  accounts.
- **Technical point:** the server already sent clues only to each player's own channel. The
  screen joins the room channel but is not a game player, so it never receives clues. An
  end-to-end test checks that no clue text ever appears on the screen.
- **Tests added:** 13 unit tests for screen rooms (host rules, counting players, the screen
  leaving) and one end-to-end test with a screen and two players, including axe checks.
- **New dependency:** `qrcode` (MIT) for the QR code. Production audit is still 0
  vulnerabilities.

## Wireframes: drawn after the build

- **Plan:** "Wireframes and design tokens in Figma" in sprint 1, before building the views.
- **Done:** the views were designed directly in code. Low-fidelity wireframes of the five main
  views were drawn afterwards as SVG files in [`docs/wireframes/`](wireframes/), and can be
  imported into Figma. Design tokens exist as CSS custom properties in `client/src/index.css`.
- **In the report:** say that the wireframes document the finished layout and were not used to
  plan it. A reflection could cover what planning on paper first might have changed, for example
  the room code under "Team" during the game, which was only added after testing showed that it
  was missing.

## Future work

### Several teams in a big screen room

Suggested after a user test of big screen mode: a whole class does not fit in one team of six.
Left out on purpose, because it changes the game engine from one team per room to several, which
is about a week of work and would have taken time from testing and the report.

A possible design:

- Only in big screen rooms. The screen chooses 2–4 teams. Up to 24 players, at least 2 per team.
- Teams are drawn at random and evenly when the game starts, and shown in the lobby.
- Every team gets the same question, with the clues split inside each team.
- The round ends when every team has answered or the time is up. Teams do not see each other's
  answers until then.
- Points per team. The screen shows every team's answer, a scoreboard and a winning team.

Open questions: random teams or let players choose, and whether a round should always run to the
end of the timer, so that every team gets the same time.

### Competing between rooms

Works today without changes: open one big screen per team (a tab or a device each), choose the
same settings in every room, and compare the final scores. Up to 6 players per room.

Limits: the questions come in a different random order in each room, there is no shared
scoreboard, and each room moves at its own pace. A small "competition code" that gives every
room with the same code the same questions in the same order would make it fairer.

### Other ideas

- Players or teachers write their own quiz packs in the app, with the same validation rules.
- An "impostor" mode where one player gets a false clue and the team votes on who it was.

## Known limitations (worth discussing in the report)

- **Rooms live in memory.** A server restart or a deploy ends all running games. Saved results
  in the database are not affected.
- **Host offline at a result.** If the host loses the connection, nobody can continue to the next
  round until the host is back, or until 60 seconds have passed and another player becomes host.
- **Taking a seat back with code and nickname.** Within 60 seconds, anyone who knows the room code
  and the nickname of an offline player can take that seat. Acceptable for a party game among
  people who know each other.
- **Database region.** The Neon database is in London (eu-west-2). The UK is not in the EU, but
  the EU recognises its data protection as adequate. Only nicknames are stored.
