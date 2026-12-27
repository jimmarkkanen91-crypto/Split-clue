# Final report – outline

An outline for the final report, following the headings of the Medieinstitutet project plan
template. It lists what belongs under each heading and where to find the material. Write the
text yourself: the report, and especially the reflection, is what is assessed.

Tip: keep the plan's text where it still holds, and add a short "Result" or "Outcome" part under
each heading that says what actually happened.

## Project idea summary

- 3–5 sentences, as in the plan. Add one sentence on the result: deployed at
  https://split-clue.onrender.com.

## Application flow

- Keep the flow diagram from the plan.
- Note what changed: during a game the team list with the room code is shown, and a player can
  get back in after a reload or a closed tab.
- Material: [wireframes](wireframes/README.md) (say they were drawn after the build).

## Purpose and target audience

- Mostly unchanged from the plan.
- Optional: what the user tests showed about the idea (did players talk to each other?).

## Goal

- Go through each goal in the plan and say if it was met:
  - Deployed, playable app for 2–6 players in real time: met.
  - At least 3 quiz packs with 15+ questions: met (3 × 15).
  - Host view and final score screen: met.
  - WCAG 2.2 AA oriented accessibility: axe checks in CI, manual NVDA and keyboard test.

## Activity and time plan

- Screenshot of the Trello board at the end (most cards in Done).
- Per sprint: what was planned, what was done, what moved.
- Material: Trello, GitHub commit history and CI runs.
- Deviations to mention: see [report notes](report-notes.md) (team answer, hosting, wireframes).
- Extra work that was not in the plan: reconnect with room code and nickname, writing the quiz
  content, dependency security update.

## Site map / function analysis / technical breakdown

- Routes became views in one page instead of separate URLs. Say why if you know, or note it as a
  simplification.
- Architecture: React client, Node/Express/Socket.IO server, PostgreSQL on Neon, one Render
  service. Update the architecture diagram from the plan (one service instead of two).
- Key technical points, with the reason for each:
  - The server decides everything (scores, answers, timer).
  - Clues are sent privately to each player.
  - Answer matching ignores case, accents and punctuation.
  - Content validation stops clues that give away the answer.
  - Reconnect with session tokens.
- Material: [events.md](events.md) (event tables and sequence diagram).

## Database structure

- The schema from the plan was built: QuizPack, Question, ClueFragment, Game, GamePlayer,
  GameRound. Add the diagram.
- Note: rooms in play live in memory, and only finished games are saved. Only nicknames are
  stored.
- Material: `server/prisma/schema.prisma`.

## User stories

- Keep the three personas. For each, say how the finished app meets their need:
  - Sara: no accounts, quick start, timer can be turned off.
  - Omar: keyboard and screen reader test results.
  - Linnea: reconnect after a lost connection.

## Accessibility

- What was done: semantic HTML, focus management, live regions, text plus icon instead of colour
  only, 44 px touch targets, layout at 320 px and 200% zoom, reduced motion.
- How it was checked: axe in CI on every view, a phone layout test, keyboard tests, NVDA.
- The keyboard bug in the settings and what it taught you. Material: report notes.

## Test plan → test results

- Unit tests: 172, Vitest. End-to-end: 5 Playwright tests with axe. Everything runs in CI on
  every push.
- Real bugs the tests found: the page was 1691 px wide on a phone, and the score table could not
  be reached with the keyboard.
- User tests, rounds 1 and 2: tasks and findings.
- Material: report notes, `e2e/`, GitHub Actions.

## Tech stack

- Mostly as planned. Deviations: one Render service instead of Vercel plus Render, and no React
  Router, because the views switch by game state instead of by URL.
- Why a JavaScript stack in a .NET programme: your own reason.
- Security: `npm audit`, 0 vulnerabilities in production, dev-only ones left on purpose.
  Material: report notes.

## References

- Socket.IO, Prisma, Playwright, axe-core, WCAG 2.2 and the A11Y Project checklist.
- Inspiration: Keep Talking and Nobody Explodes, Kahoot, Jackbox.

## Reflection (your own words)

- What went well, and what you would do differently.
- What you learned, technically and about planning.
- Use of AI tools: what you used them for and how you checked the result. Follow the school's
  rules on this.
