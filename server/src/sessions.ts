import { randomBytes } from 'node:crypto';

const TOKEN_MAX_LENGTH = 100;

/**
 * Maps secret tokens to players. The token is separate from the player id because
 * player ids are shared with everyone in the room, so they must not work as a key.
 */
export class SessionStore {
  private readonly playerByToken = new Map<string, string>();
  private readonly tokenByPlayer = new Map<string, string>();

  constructor(
    private readonly newToken: () => string = () => randomBytes(32).toString('base64url'),
  ) {}

  /** Creates a new token for the player. Any older token for the same player stops working. */
  create(playerId: string): string {
    this.remove(playerId);
    const token = this.newToken();
    this.playerByToken.set(token, playerId);
    this.tokenByPlayer.set(playerId, token);
    return token;
  }

  playerFor(token: unknown): string | undefined {
    if (typeof token !== 'string' || token.length > TOKEN_MAX_LENGTH) return undefined;
    return this.playerByToken.get(token);
  }

  remove(playerId: string): void {
    const token = this.tokenByPlayer.get(playerId);
    if (token) this.playerByToken.delete(token);
    this.tokenByPlayer.delete(playerId);
  }

  get size(): number {
    return this.tokenByPlayer.size;
  }
}
