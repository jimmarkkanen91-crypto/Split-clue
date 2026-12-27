/** Loads server/.env in development. In production the hosting provider sets the variables. */
export function loadEnv(): void {
  try {
    process.loadEnvFile('.env');
  } catch {
    // No .env file: use the real environment variables.
  }
}
