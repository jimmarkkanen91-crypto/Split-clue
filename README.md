# Split Clue

A real-time co-operative quiz where every player sees only part of the clue.
Degree project, Systemutvecklare .NET, Medieinstitutet.

## Structure

```
split-clue/
├── client/   React + TypeScript + Vite
├── server/   Node + Express + Socket.IO + TypeScript
└── docs/     Project plan, diagrams, board screenshot
```

## Getting started

Requires Node.js 20 or later.

```bash
npm install
```

Run the server and the client in two separate terminals:

```bash
npm run dev:server   # http://localhost:3001
npm run dev:client   # http://localhost:5173
```

Open http://localhost:5173 in two browser windows. Create a room in one, then join it with the
room code in the other. Both windows show the same lobby, updated in real time.

Health check: http://localhost:3001/health

## Scripts

| Script               | Description                                         |
| -------------------- | --------------------------------------------------- |
| `npm run dev:server` | Start the server with auto-reload                   |
| `npm run dev:client` | Start the Vite dev server                           |
| `npm run build`      | Type-check and build both client and server         |
| `npm run lint`       | Run ESLint (including jsx-a11y accessibility rules) |
| `npm test`           | Run unit tests (Vitest)                             |
| `npm run format`     | Format all files with Prettier                      |

CI (GitHub Actions) runs lint, tests, build and a formatting check on every push to `main`.

## Planning

Sprint board: https://trello.com/b/wqGS7oLM/split-clue
