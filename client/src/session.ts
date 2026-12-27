// The token is kept in sessionStorage: it survives a reload, but is not shared between tabs
// and is gone when the tab is closed.
const KEY = 'split-clue:token';

export function saveToken(token: string): void {
  try {
    sessionStorage.setItem(KEY, token);
  } catch {
    // Storage can be blocked. The game still works, but a reload will leave the room.
  }
}

export function loadToken(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function clearToken(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear if storage is blocked.
  }
}
