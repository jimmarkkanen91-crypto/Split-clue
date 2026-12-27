# Split Clue – final report (DRAFT)

> **Draft written with AI assistance.** Read every part, change what does not match your own
> experience, and rewrite in your own words where needed. Parts marked **[TODO]** need your
> input. Follow the school's rules on stating the use of AI. Remove this box before handing in.

**Jim Markkanen**
Degree Project Systemutvecklare .NET, Medieinstitutet
2027-01-04

- Live app: https://split-clue.onrender.com
- Source code: https://github.com/jimmarkkanen91-crypto/Split-clue
- Sprint board: https://trello.com/b/wqGS7oLM/split-clue

---

## Project idea summary

Split Clue is a real-time co-operative quiz for 2–6 players. A host creates a room and the other
players join with a short code on their own devices. In each round the team gets one question,
but the clue is split between the players, so everyone sees only a part of it. The team has to
talk, combine the parts and send one answer together.

**Result:** the game is finished and deployed. On top of the plan, it has a big screen mode for
classrooms, where a teacher runs the game on a projector and the students play on their phones.

## Application flow

![Figure 1. Application flow](diagrams/flow.svg)

_Figure 1. Application flow, updated with big screen rooms._

The flow is the same as planned: start page, create or join a room, lobby, rounds, round result
and final score. Two things were added during the project:

- **Team list during the game.** The room code and the players are shown during every round, so a
  player who loses the connection can get back in.
- **Big screen rooms.** A room can be created for a big screen. The screen shows the room code and
  a QR code, and runs the game, but never shows the clues.

Wireframes of the five main views are shown in figures 2–6. They were drawn after the views
were built, so they document the finished layout. They were not used to plan it.

![Figure 2. Wireframe: start page](wireframes/1-start.svg)
![Figure 3. Wireframe: lobby](wireframes/2-lobby.svg)
![Figure 4. Wireframe: round](wireframes/3-round.svg)
![Figure 5. Wireframe: round result](wireframes/4-result.svg)
![Figure 6. Wireframe: final score](wireframes/5-final.svg)

_Figures 2–6. Wireframes of the start page, lobby, round, round result and final score._

Figures 7–12 show the finished app. The player views are taken at phone width, and the big screen
views at 1280 × 800 pixels.

![Figure 7. Start page](screenshots/1-start-page.png)
![Figure 8. Lobby, player view](screenshots/2-lobby-player.png)
![Figure 9. Round, player view with private clues](screenshots/3-round-player.png)
![Figure 10. Big screen lobby with room code and QR code](screenshots/4-big-screen-lobby.png)
![Figure 11. Big screen during a round, without clues](screenshots/5-big-screen-round.png)
![Figure 12. Big screen round result](screenshots/6-big-screen-result.png)

_Figures 7–12. Screenshots of the finished app. Figures 9 and 11 show the same round: the player
sees their own clues, and the big screen shows only the question, the timer and the team._

## Purpose

Most quiz games are competitive and reward the fastest player. Split Clue rewards communication
instead: nobody can answer alone, so the team has to share what they know. This makes it suitable
for classrooms, team events and groups of friends, and also for people who do not enjoy
fast-paced competition.

The project was also a way to work with real-time state, where several devices must see the same
game at the same time, while keeping accessibility and security in focus.

## Target audience

- Friend groups and families who play together, in the same room or on a video call.
- Teachers and team leaders who want a short collaboration exercise.
- Players who use a keyboard or a screen reader, who are often left out of game interfaces.

## Goal

| Goal in the plan                                    | Result                                                                                        |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Deployed, playable app for 2–6 players in real time | Met. Deployed on Render with a PostgreSQL database on Neon.                                   |
| At least 3 quiz packs with 15+ questions each       | Met. General knowledge, Science and nature, and Around the world, 15 questions each.          |
| Host view and final score screen                    | Met. The host chooses pack, rounds and time per round, and the final score shows every round. |
| WCAG 2.2 AA oriented accessibility                  | Met as far as tested: axe checks in CI on every view, a manual keyboard test and NVDA.        |
| Reconnect after a lost connection                   | Met. A player keeps their place for 60 seconds.                                               |

## Activity and time plan

[TODO: take a screenshot of the Trello board, save it as docs/screenshots/trello.png, and replace
this line with: ![Figure 13. Trello board at the end of the project](screenshots/trello.png)]

The plan had three sprints and about 80 story points.

- **Sprint 1 (foundation):** repository, TypeScript, linting and CI, the server with Socket.IO,
  rooms with codes and nickname validation, the lobby, the quiz data model, and an accessible base
  layout.
- **Sprint 2 (core gameplay):** the game engine on the server, splitting clues between players,
  the round view, team answers, a timer controlled by the server, scoring, results and
  reconnecting.
- **Sprint 3 (polish):** host settings, the final score screen, end-to-end tests, phone layout,
  the database and deployment, quiz content, dependency updates and documentation.

**Added outside the plan:** reconnecting with room code and nickname after a closed tab (about
3 SP) and big screen mode for classrooms (about 13 SP).

### Deviations from the plan

- **Team answer.** The plan said "host confirms or majority". Instead, the first answer that any
  player sends counts for the team. The team agrees before anyone sends, so a vote would add a
  step without adding much, and the simpler flow is easier to follow with a screen reader.
- **Hosting.** The plan said frontend on Vercel or Netlify and backend on Render. The app runs as
  one service on Render, where the server also delivers the built client. Client and server
  then share one address, so no CORS setup is needed. The trade-off is that the free plan stops
  after 15 minutes without visitors, and the next visit takes about a minute.
- **Routing.** Instead of React Router with separate URLs, the views switch based on the game
  state that the server sends. A player can never end up on a URL that does not match the game.
- **Wireframes.** Planned in Figma before building, but the views were designed directly in code.
  The wireframes were drawn afterwards.

- **User tests.** The plan said user tests with real people in two rounds. Both rounds were done
  by me, playing as several players in separate browser sessions. See Test results.

### How the time plan worked

The time plan held. The planned work for all three sprints was finished with time to spare,
which is why there was room for big screen mode, about 13 story points that were not in the
plan.

The largest tasks in the plan, at 5 story points each, were the game engine, the round view and
reconnecting. They were split into small parts with unit tests from the start, so problems
showed up early and could be fixed in the same step. Work that was not in the plan took the extra time
instead: writing and checking the quiz content (45 questions with six clues each), connecting
and migrating the database, setting up deployment, and updating dependencies after the security
audit.

The planned scope was about 80 story points, and big screen mode and reconnecting with room code
and nickname added about 16 more.

## Site map / function analysis / technical breakdown

### Architecture

![Figure 14. Architecture](diagrams/architecture.svg)

_Figure 14. Architecture. One Render service delivers the client and runs the Socket.IO server.
The plan had two separate services._

- **Client:** React and TypeScript, built with Vite.
- **Server:** Node.js with Express and Socket.IO, written in TypeScript. In production it also
  serves the built client.
- **Database:** PostgreSQL on Neon, through Prisma. Quiz packs and finished games are stored
  there.
- **Active rooms and games** live in the server's memory, for speed.

### Key technical choices

- **The server decides everything.** Clients only send what the player wants to do, such as
  "join", "ready" or "this is our answer". The server checks it, changes the state and sends the
  result back. Scores, correct answers and the timer exist only on the server, so a player cannot
  cheat from the browser.
- **Clues are private.** Each player's clues are sent only to that player's own connection. The
  shared game state never contains clues, and it contains the correct answer only after the round
  has ended. In big screen rooms the screen is in the room but is not a player, so it never gets
  any clues. An end-to-end test checks this in every round.
- **Every input is validated.** Each real-time event checks its payload. Invalid input gets an
  error code back and changes nothing.
- **Answer matching** ignores capital letters, accents, punctuation and a leading "the" or "a",
  so "the Eiffel tower" and "Eiffel Tower" count the same.
- **Content validation.** Every question needs exactly six clues, and no single clue may contain
  the answer. The rule runs in the unit tests and before content is written to the database.
- **Reconnecting.** Each browser tab keeps a secret token. After a reload the tab uses it to get
  back into the same room and round with the same clues. After a closed tab, the player can take
  their place back with the same room code and nickname within 60 seconds.

All real-time events, who may send them and the error codes are listed in the event reference
(attachment / `docs/events.md`).

## Database structure

![Figure 15. Database structure](diagrams/database.svg)

_Figure 15. Database structure._

The schema follows the plan:

- `QuizPack`, `Question` and `ClueFragment` hold the quiz content.
- `Game`, `GamePlayer` and `GameRound` hold finished games.

Only nicknames are stored. There are no accounts and no other personal data. Migrations are
managed with Prisma, and every deploy applies new migrations and copies the quiz packs from the
code into the database.

## User stories

### Persona 1: Sara, 34, primary school teacher

Sara wants a short activity where her class cooperates instead of competes. With big screen
mode she creates a room on the classroom computer, and the pupils scan the QR code on the
projector and join on their tablets. She chooses a quiz pack and turns the timer off, so the
pupils can take the time they need. No accounts are needed, so the game starts in about a
minute.

### Persona 2: Omar, 27, keyboard and screen reader user

Omar joins with only the keyboard. The first Tab reaches "Skip to content". Round start, short
time warnings and results are read by his screen reader, and right or wrong is shown with text
and an icon, not only colour. A keyboard problem in the host settings was found and fixed during
the project (see Accessibility).

### Persona 3: Linnea, 22, student

Linnea hosts a game night on a video call. A friend loses the connection in the middle of a
round. He reloads the page and is back in the same round with the same clues, so the game goes
on without a restart.

## Accessibility

### What was done

- Semantic HTML first, with ARIA only where needed.
- Focus moves to the heading when the view changes.
- Live regions announce round start, time warnings and results. The timer is not read every
  second.
- Errors are shown next to the field with text and an icon, and focus moves to the field.
- Required fields are marked with text, and right and wrong use text and icons, not only colour.
- Buttons, fields and lists are at least 44 px high.
- The layout works from 320 px wide and at 200% zoom, and respects "reduced motion".
- The timer can be turned off.

### How it was checked

- **axe** runs in the end-to-end tests on every view, in CI on every push. It found no WCAG 2.2 A
  or AA problems.
- **Phone layout test:** a whole game at 320 px. It found two real problems: a long answer made
  the page 1691 px wide, and the score table could not be reached with the keyboard. Both were
  fixed.
- **Manual keyboard test:** in the lobby, the host could only change "Rounds" one step with the
  arrow keys before focus left the list. The list was disabled while a change was saved, and a
  disabled element loses focus. It is fixed, and an end-to-end test now covers it.
- **NVDA:** round start, time warnings and results were read as intended.

The keyboard bug was found by hand and not by axe. Automated checks are useful, but they cannot
tell how focus behaves while someone uses the page.

## Test plan → test results

- **Unit tests (Vitest):** 185 tests for rooms, game rules, scoring, answer matching, clue
  splitting, settings, sessions and quiz content.
- **End-to-end tests (Playwright):** 6 tests in real browsers against the built app:
  - three players play a whole game, and a reload in the middle keeps the clues
  - an unknown room code shows an error next to the field
  - the host steps through a setting with the arrow keys
  - the skip link is the first thing reached with the keyboard
  - every view fits a 320 px phone
  - a big screen runs a game and never shows a clue
- **CI:** lint, unit tests, build, formatting and the end-to-end tests run on GitHub Actions on
  every push.
- **Manual tests (instead of user tests):** the plan said two rounds of user tests with real
  people. Both rounds were done by me, playing as several players at once in separate browser
  sessions, with the tasks from the plan: create a room and invite others, play one round, and
  join again after closing the tab. Both rounds worked.
  - The first manual test showed that the room code was missing during the game, which made
    rejoining after a closed tab impossible. It was fixed.
  - **Limitation:** these tests show that the flow works, but not how a person who has never
    seen the game understands it. That would need tests with real users, which is the most
    important next step.

## Tech stack

The stack is TypeScript on both client and server, so the same types describe the real-time
events on both sides. If one side changes an event and the other side does not match, the build
fails.

I chose a JavaScript/TypeScript stack even though I study .NET, for two reasons. I wanted to
learn a new stack and broaden my skills beyond .NET. And Socket.IO makes real-time communication
simple, while the same TypeScript types can be shared by the client and the server.

- **Frontend:** React 18, TypeScript, Vite
- **Backend:** Node.js, Express, Socket.IO
- **Database:** PostgreSQL on Neon, Prisma
- **Testing:** Vitest, Playwright, axe-core
- **Deployment:** GitHub Actions for CI, one web service on Render
- **Development:** ESLint with the jsx-a11y accessibility rules, Prettier, strict TypeScript
- **Other:** `qrcode` for the QR code on the big screen

### Security

`npm audit` showed 23 known vulnerabilities in the dependencies. After updating to patched
versions, the packages that run in production have **0 known vulnerabilities**. Seven remain in
the development tools Vitest and Vite. They can only be fixed with new major versions, and they
only matter if a development server is open to the network, which this project never does. They
are left for a separate update.

## Known limitations

- Rooms live in memory, so a server restart or a deploy ends running games. Saved results are
  not affected.
- If the host is offline at a round result, nobody can continue until the host is back, or until
  60 seconds have passed and another player becomes host.
- Within 60 seconds, anyone who knows the room code and the nickname of an offline player can
  take that seat. This is acceptable for a party game among people who know each other.
- The database is in London. The UK is not in the EU, but the EU recognises its data protection
  as adequate, and only nicknames are stored.

## Future work

- **Several teams in one big screen room**, so a whole class can play at once and compete. It was
  left out because it changes the game engine and is about a week of work.
- **Competing between rooms** already works with one big screen per team. A "competition code"
  could give every room the same questions in the same order.
- Own quiz packs written in the app, and an "impostor" mode with one false clue.

## Reflection

What went well was that most of the tests passed, and I did not get stuck on any one problem for
long.

Two things were harder than expected. The first was the database. Getting Prisma to work with
Neon took several attempts: the connection settings ended up in `.env.local` instead of `.env`,
and migrations need the direct connection, not the pooled one that the server uses. I solved it
by giving Prisma both connections, one for the server and one for migrations, and by loading
`.env.local` before every database command.

The second was keyboard focus in the host settings. The host could only change a setting one
step with the arrow keys before focus left the list, and it took time to understand why: the
list was disabled while a change was saved, and a disabled element loses focus. The fix was to
never disable the list and to show the new choice at once. I also wrote a test that presses the
arrow key twice, so the problem cannot come back without being noticed.

If I did the project again, I would change three things:

- Draw wireframes before building. Then the room code during the game might have been there from
  the start, instead of being added after testing showed it was missing.
- Test with real users earlier, not only with my own sessions. My tests show that the flow works,
  but not how someone who has never seen the game understands it.
- Choose the database and the hosting in the first sprint. They came late, so the setup work
  landed at the end of the project.
  I learned to use new tools such as Render and Neon. I also learned how real-time communication
  works with Socket.IO, and why the server has to decide everything, such as scores, correct
  answers and the timer, so that nobody can cheat from the browser. And I learned how to work with
  a database in the cloud: how migrations change the tables step by step, and the difference
  between a direct connection, which migrations need, and a pooled connection, which the running
  server uses.

### Use of AI tools

I developed Split Clue with the help of an AI coding assistant (Kiro), which I used as a tool
throughout the project. Based on my project plan, I decided what to build and in which order,
and gave the assistant instructions for each part. I used the assistant to write code, the
automated tests and the documentation, and a first draft of this report.

My own work was to plan and prioritise the features, to set up GitHub, Neon, Render and Trello,
and to run, test and review everything that was produced. Through my own testing I found
problems that the automated tests had missed, for example that the room code was not shown
during a game and that keyboard focus was lost in the host settings, and I had them fixed. I
also chose to add big screen mode when the planned work was done. Before every change was
published, I checked it by playing the game, by running the unit tests, end-to-end tests and
accessibility checks, and by reading through the code and the text.

## References

- Socket.IO documentation: https://socket.io/docs/
- Prisma documentation: https://www.prisma.io/docs
- Playwright documentation: https://playwright.dev/
- axe-core: https://github.com/dequelabs/axe-core
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- A11Y Project checklist: https://www.a11yproject.com/checklist/
- European Accessibility Act: https://en.wikipedia.org/wiki/European_Accessibility_Act
- Inspiration: Keep Talking and Nobody Explodes (information split between players), Kahoot
  (host and join code), Jackbox Games (party format)
