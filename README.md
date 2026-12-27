# Split Clue

A real-time co-operative quiz where every player sees only part of the clue.
Degree project, Systemutvecklare .NET, Medieinstitutet.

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

1. Create a free database on [Neon](https://neon.tech) and copy the **direct** connection string
   (not the pooled one).
2. Copy `server/.env.example` to `server/.env` and paste the connection string as `DATABASE_URL`.
3. Create the tables and load the quiz packs:

```bash
npm run db:migrate   # first time: creates the tables and a migration named after your input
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

## Scripts

| Script               | Description                                         |
| -------------------- | --------------------------------------------------- |
| `npm run dev:server` | Start the server with auto-reload                   |
| `npm run dev:client` | Start the Vite dev server                           |
| `npm run build`      | Type-check and build both client and server         |
| `npm run lint`       | Run ESLint (including jsx-a11y accessibility rules) |
| `npm test`           | Run unit tests (Vitest)                             |
| `npm run format`     | Format all files with Prettier                      |
| `npm run db:migrate` | Create or update the database tables                |
| `npm run db:seed`    | Load the quiz packs into the database               |
| `npm run db:studio`  | Browse the database in the browser                  |

CI (GitHub Actions) runs lint, tests, build and a formatting check on every push to `main`.

## Planning

Sprint board: https://trello.com/b/wqGS7oLM/split-clue
