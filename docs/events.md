# Real-time events

Client and server talk over Socket.IO. The contract is typed in
[`server/src/events.ts`](../server/src/events.ts), and the client imports the same types, so a
change on one side that does not match the other fails the TypeScript build.

## Principles

- **The server decides.** Clients only send what the player wants to do. The server checks it,
  changes the state and sends the result back. Scores, correct answers and the timer live on the
  server only.
- **Never trust the payload.** Every handler validates its input. Invalid input gets an error
  code back and changes nothing.
- **Clues are private.** `game:fragments` goes to one player's own channel. The shared
  `game:state` never contains clues, and it contains the correct answer only after the round has
  ended.
- **Acknowledgements.** Events that can fail take a callback (`ack`). It receives
  `{ ok: true, data }` or `{ ok: false, error }`, where `error` is one of the error codes below.
  The client waits 5 seconds for it before it shows "The server did not answer".

## Client to server

| Event            | Payload                 | Ack data         | Who    | What it does                                                                                              |
| ---------------- | ----------------------- | ---------------- | ------ | --------------------------------------------------------------------------------------------------------- |
| `room:create`    | `{ nickname }`          | `ResumedSession` | Anyone | Creates a room with a new 5-character code. The creator becomes host.                                     |
| `screen:create`  | none                    | `ResumedSession` | Anyone | Creates a room run by a big screen. The screen is host but not a player, and never gets clues.            |
| `room:join`      | `{ code, nickname }`    | `ResumedSession` | Anyone | Joins a room in the lobby. With the nickname of an offline player, takes that place back (also mid-game). |
| `session:resume` | `{ token }`             | `ResumedSession` | Anyone | Gets back into the room after a reload, with the game state and own clues.                                |
| `room:leave`     | none                    | none             | Player | Leaves the room for good. The next player becomes host. An empty room is closed.                          |
| `player:ready`   | `{ ready }`             | none             | Player | Marks the player as ready or not ready. Only in the lobby.                                                |
| `room:settings`  | `Partial<GameSettings>` | `null`           | Host   | Changes quiz pack, rounds or time per round. Only the sent fields change. Only in the lobby.              |
| `game:start`     | none                    | `null`           | Host   | Starts the game. Needs at least 2 players, all online and ready.                                          |
| `game:answer`    | `{ answer }`            | `null`           | Player | Sends the team answer (1–100 characters). The first answer ends the round for everyone.                   |
| `game:next`      | none                    | `null`           | Host   | Goes from a round result to the next round, or to the final score after the last round.                   |
| `game:reset`     | none                    | `null`           | Host   | Goes from the final score back to the lobby. Ready is cleared for everyone.                               |
| `client:ping`    | none                    | server time (ms) | Anyone | Connection check.                                                                                         |

`ResumedSession` contains the room, the player's id, a new secret `token`, and, when the player
returns to a running game, the game state and the player's own clues.

## Server to client

| Event            | Payload                | Sent to              | When                                                                                        |
| ---------------- | ---------------------- | -------------------- | ------------------------------------------------------------------------------------------- |
| `room:state`     | `RoomState`            | Everyone in the room | A player joins, leaves, goes offline or online, changes ready or settings.                  |
| `game:state`     | `GameState` or `null`  | Everyone in the room | A round starts, ends (answer or time up), or the game ends. `null` means back in the lobby. |
| `game:fragments` | `{ round, fragments }` | One player only      | A round starts. Each player gets their own share of the clues.                              |

## A game, step by step

```mermaid
sequenceDiagram
    participant H as Host
    participant S as Server
    participant P as Player
    H->>S: room:create { nickname }
    S-->>H: ack: room, token
    P->>S: room:join { code, nickname }
    S-->>P: ack: room, token
    S->>H: room:state (2 players)
    H->>S: room:settings { rounds: 3 }
    S->>H: room:state (new settings)
    S->>P: room:state (new settings)
    H->>S: player:ready
    P->>S: player:ready
    H->>S: game:start
    S->>H: game:fragments (only Host's clues)
    S->>P: game:fragments (only Player's clues)
    S->>H: game:state (round 1)
    S->>P: game:state (round 1)
    P->>S: game:answer { answer }
    S->>H: game:state (result, correct answer)
    S->>P: game:state (result, correct answer)
    H->>S: game:next
```

## Big screen rooms

- `RoomState.screen` is set in rooms created with `screen:create`. The screen is the host: only
  it can change settings, start the game and move it on. No player is host.
- The screen is in the room channel, so it gets `room:state` and `game:state`. It is not a game
  player, so `game:fragments` is never sent to it.
- The screen is not counted as a player: a game still needs 2 players.
- The screen reconnects with `session:resume` like a player. If it is gone for good, the room
  becomes a normal room and the first player becomes host. An empty screen room stays open.

## Reconnecting

- A player who loses the connection is marked offline (`connected: false`) and keeps their place
  for 60 seconds. After that the server removes them.
- **Reload:** the tab keeps the token in `sessionStorage` and sends `session:resume` as soon as it
  is connected again. Each resume returns a new token, so an old copy stops working.
- **Closed tab:** `room:join` with the same code and nickname takes the place back. This only
  matches players who are offline, so a seat in use cannot be taken over.
- If the same player connects from a second tab, the server closes the first tab's connection.

## Error codes

| Code                 | Meaning                                                         |
| -------------------- | --------------------------------------------------------------- |
| `INVALID_NICKNAME`   | 2–16 characters: letters, numbers, spaces, `-` or `_`.          |
| `NICKNAME_TAKEN`     | Another player in the room has the same nickname (any case).    |
| `INVALID_CODE`       | Not a 5-character room code.                                    |
| `ROOM_NOT_FOUND`     | No room with that code.                                         |
| `ROOM_FULL`          | The room already has 6 players.                                 |
| `ALREADY_IN_ROOM`    | This connection is already in a room.                           |
| `NOT_IN_ROOM`        | This connection is not in a room.                               |
| `GAME_IN_PROGRESS`   | Not allowed while a game is running, for example joining.       |
| `NOT_HOST`           | Only the host may do this.                                      |
| `NOT_ENOUGH_PLAYERS` | A game needs at least 2 players.                                |
| `NOT_ALL_READY`      | Every player must be online and ready.                          |
| `PACK_NOT_FOUND`     | The quiz pack could not be loaded.                              |
| `WRONG_PHASE`        | Not allowed now, for example a second answer in the same round. |
| `INVALID_ANSWER`     | The answer is empty or longer than 100 characters.              |
| `TIME_UP`            | The answer arrived after the round's time ran out.              |
| `SESSION_EXPIRED`    | The token or the place in the room is no longer valid.          |
| `INVALID_SETTINGS`   | A setting is not one of the allowed choices.                    |
