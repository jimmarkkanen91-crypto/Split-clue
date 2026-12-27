# Split Clue

A real-time co-operative quiz where every player sees only part of the clue.
Degree project, Systemutvecklare .NET, Medieinstitutet.

**Live:** https://split-clue.onrender.com (the first visit after a quiet period can take about a
minute while the free server starts).

## Structure

```
split-clue/
├── client/          React + TypeScript + Vite
├── server/          Node + Express + Socket.IO + TypeScript
│   ├── prisma/      Database schema and migrations (PostgreSQL)
│   └── src/quiz/    Quiz content and rules for valid questions
└── docs/            Project plan, diagrams, board screenshot
```

## Getting started

Requires Node.js 20.12 or later.

```bash
npm install
```

Run the server and the client in two separate terminals:

```bash
npm run dev:server   # http://localhost:3001
npm run dev:client   # http://localhost:5173
```

Open http://localhost:5173 in two browser windows. Create a room in one, then join it with the
room code in the other.

Without a database the server uses the built-in quiz packs and does not save results. That is
enough for development and is what the tests and CI use.

## Database (PostgreSQL)

The database is a free PostgreSQL project on [Neon](https://neon.tech).

1. In the `server` folder, run `neon init` to link the Neon project. It writes `DATABASE_URL`
   (pooled, used by the server) and `DATABASE_URL_UNPOOLED` (direct, used by migrations) to
   `server/.env.local`. You can also fill in `server/.env` by hand from `server/.env.example`.
2. Create the tables and load the quiz packs:

```bash
npm run db:migrate   # applies migrations, and creates a new one when the schema has changed
npm run db:seed      # copies the packs in server/src/quiz/packs into the database
```

Run `npm run db:seed` again after editing quiz content. `npm run db:studio` opens a browser view
of the data. Finished games are saved to the `Game`, `GamePlayer` and `GameRound` tables.

## Reconnecting

A player who reloads the page or loses the connection keeps their place for 60 seconds:

- **Reload or network drop:** the browser tab stores a secret token in `sessionStorage` and uses
  it to get back into the same room and round, with the same clues.
- **Closed tab:** join again with the same room code and nickname. The room code is shown during
  the game for this reason. Only offline players can be taken back this way, so a seat that is in
  use cannot be taken over.

Opening the same session in a second tab moves the player there and closes the first tab's
connection.

## Deployment (Render)

The app runs as one web service on [Render](https://render.com). The server delivers the built
client, so client and server share one address and no CORS setup is needed. `render.yaml`
describes the service.

1. In Render, choose **New > Blueprint** and connect this GitHub repository.
2. Fill in `DATABASE_URL` and `DATABASE_URL_UNPOOLED` with the values from `server/.env.local`.
3. Every push to `main` builds the app, applies new database migrations and restarts the
   service. Render checks `/health` before it sends traffic to a new version.

The free plan stops the service after 15 minutes without visitors. The next visit then takes
about a minute, and rooms that were open are gone, because they live in memory.

## Scripts

| Script               | Description                                          |
| -------------------- | ---------------------------------------------------- |
| `npm run dev:server` | Start the server with auto-reload                    |
| `npm run dev:client` | Start the Vite dev server                            |
| `npm run build`      | Type-check and build both client and server          |
| `npm run lint`       | Run ESLint (including jsx-a11y accessibility rules)  |
| `npm test`           | Run unit tests (Vitest)                              |
| `npm run test:e2e`   | End-to-end and axe tests (run `npm run build` first) |
| `npm run format`     | Format all files with Prettier                       |
| `npm run db:migrate` | Create or update the database tables                 |
| `npm run db:seed`    | Load the quiz packs into the database                |
| `npm run db:studio`  | Browse the database in the browser                   |

CI (GitHub Actions) runs lint, unit tests, build, a formatting check and the end-to-end tests on
every push to `main`. The end-to-end tests (Playwright) play a whole game with three browsers
against the built app and check every view with axe for WCAG 2.2 AA problems. They always use the
built-in quiz packs and never the real database. Before the first local run, install the browser
with `npx playwright install chromium`.

## Documentation

- [User guide](docs/user-guide.md): how to host and play, and what to do if something goes wrong.
- [Real-time events](docs/events.md): every Socket.IO event, who may send it and the error codes.
- [Report notes](docs/report-notes.md): deviations from the project plan and known limitations.
- [Wireframes](docs/wireframes/README.md): low-fidelity sketches of the five main views.

## Planning

Sprint board: https://trello.com/b/wqGS7oLM/split-clue
