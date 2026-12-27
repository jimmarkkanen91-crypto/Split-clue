// Runs a command with server/.env.local and server/.env loaded, so the Prisma CLI sees the
// same variables as the server. Prisma only reads .env on its own.
// Usage: node scripts/with-env.mjs prisma migrate dev
import { spawnSync } from 'node:child_process';

for (const file of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(file);
  } catch {
    // File does not exist: skip it.
  }
}

const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error('Usage: node scripts/with-env.mjs <command> [args...]');
  process.exit(1);
}

// shell: true finds prisma/tsx in node_modules/.bin on Windows (.cmd files) as well.
const result = spawnSync(command, args, { stdio: 'inherit', shell: true, env: process.env });
process.exit(result.status ?? 1);
