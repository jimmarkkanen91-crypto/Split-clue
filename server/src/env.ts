// Local env files in development. In production the hosting provider sets the variables.
// `neon init` writes .env.local. Values already set in the environment always win.
const ENV_FILES = ['.env.local', '.env'];

export function loadEnv(): void {
  for (const file of ENV_FILES) {
    try {
      process.loadEnvFile(file);
    } catch {
      // File does not exist: skip it.
    }
  }
}
