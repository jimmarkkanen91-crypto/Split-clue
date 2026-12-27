import { useEffect, useRef } from 'react';
import type { RoomState } from '../../../server/src/events';
import { socket } from '../socket';
import { useHostAction } from '../useHostAction';
import { SettingsPanel } from './SettingsPanel';

interface Props {
  room: RoomState;
  playerId: string;
  onLeave: () => void;
}

const MIN_PLAYERS = 2;

export function LobbyView({ room, playerId, onLeave }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const start = useHostAction('game:start');
  const me = room.players.find((player) => player.id === playerId);
  // Offline players count as not ready, the same rule as on the server.
  const readyCount = room.players.filter((player) => player.ready && player.connected).length;
  const everyoneReady = room.players.length >= MIN_PLAYERS && readyCount === room.players.length;

  // Move focus to the lobby when it opens, so keyboard and screen reader users know the view changed.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  function toggleReady() {
    socket.emit('player:ready', { ready: !me?.ready });
  }

  let waitingText: string;
  if (room.players.length < MIN_PLAYERS) {
    waitingText = `Waiting for more players (at least ${MIN_PLAYERS}).`;
  } else if (everyoneReady) {
    if (me?.isHost) waitingText = 'Everyone is ready. You can start the game.';
    else if (room.screen) waitingText = 'Everyone is ready. Waiting for the big screen to start.';
    else waitingText = 'Everyone is ready. Waiting for the host to start.';
  } else {
    waitingText = `${readyCount} of ${room.players.length} players ready.`;
  }

  return (
    <section aria-labelledby="lobby-heading" className="card">
      <h2 id="lobby-heading" ref={headingRef} tabIndex={-1}>
        Lobby
      </h2>

      <p>Share this code with the other players:</p>
      <p className="room-code">
        <span aria-hidden="true">{room.code}</span>
        {/* Spaced out so screen readers read the code letter by letter. */}
        <span className="visually-hidden">Room code: {room.code.split('').join(' ')}</span>
      </p>

      <h3 id="players-heading">
        Players ({room.players.length}/{room.maxPlayers})
      </h3>
      <ul className="player-list" aria-labelledby="players-heading">
        {room.players.map((player) => (
          <li key={player.id} className="player">
            <span className="player__name">
              {player.nickname}
              {player.id === playerId && ' (you)'}
              {player.isHost && ' (host)'}
            </span>
            {/* States use text and icon, not colour alone. */}
            {player.connected ? (
              <span className={player.ready ? 'badge badge--ready' : 'badge'}>
                <span aria-hidden="true">{player.ready ? '✔ ' : '○ '}</span>
                {player.ready ? 'Ready' : 'Not ready'}
              </span>
            ) : (
              <span className="badge badge--offline">
                <span aria-hidden="true">⚠ </span>
                Offline, waiting to reconnect
              </span>
            )}
          </li>
        ))}
      </ul>

      <SettingsPanel settings={room.settings} isHost={me?.isHost ?? false} />

      <p role="status">{waitingText}</p>

      <div className="actions">
        <button type="button" onClick={toggleReady} aria-pressed={me?.ready ?? false}>
          {me?.ready ? 'I am ready' : 'Mark me as ready'}
        </button>
        {me?.isHost && (
          <button type="button" onClick={start.run} disabled={!everyoneReady || start.pending}>
            Start game
          </button>
        )}
        <button type="button" className="button-secondary" onClick={onLeave}>
          Leave room
        </button>
      </div>

      {start.errorMessage && (
        <p className="error" role="alert">
          <span aria-hidden="true">✖ </span>
          {start.errorMessage}
        </p>
      )}
    </section>
  );
}
