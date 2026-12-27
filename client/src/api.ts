import type { QuizPackSummary } from '../../server/src/events';

/**
 * Where the server runs. Empty in development, where the Vite proxy makes the server
 * same-origin. Set VITE_SERVER_URL when client and server are hosted on different domains.
 */
export const SERVER_URL: string | undefined = import.meta.env.VITE_SERVER_URL || undefined;

export async function fetchPacks(signal?: AbortSignal): Promise<QuizPackSummary[]> {
  const response = await fetch(`${SERVER_URL ?? ''}/api/packs`, { signal });
  if (!response.ok) throw new Error(`Could not load quiz packs (${response.status})`);
  return (await response.json()) as QuizPackSummary[];
}
