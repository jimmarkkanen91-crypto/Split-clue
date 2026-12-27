import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import type { GameState, PlayerState, RoomState } from '../../../server/src/events';
import { useHostAction } from '../useHostAction';
import { SettingsPanel } from './SettingsPanel';
import { Timer } from './Timer';

/**
 * The big screen in a classroom. It runs the game for the teacher and shows what everyone may
 * see: room code, question, timer and results. It never gets the clues, so it can be shown on a
 * projector without giving anything away.
 */
interface Props {
  room: RoomState;
  game: GameState | null;
  deadline: number | null;
  onLeave: () => void;
}

const MIN_PLAYERS = 2;

function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return ref;
}

export function ScreenView({ room, game, deadline, onLeave }: Props) {
  // A new key per phase and round remounts the view, which moves focus to its heading.
  const key = game ? `${game.phase}-${game.round}` : 'lobby';

  let view;
  if (!game) view = <ScreenLobby key={key} room={room} onLeave={onLeave} />;
  else if (game.phase === 'round') view = <ScreenRound key={key} game={game} deadline={deadline} />;
  else if (game.phase === 'result') view = <ScreenResult key={key} game={game} />;
  else view = <ScreenFinal key={key} game={game} onLeave={onLeave} />;

  return (
    <div className="screen-grid">
      <div>{view}</div>
      {game && <ScreenTeam room={room} />}
    </div>
  );
}

function joinUrl(code: string): string {
  return `${window.location.origin}/?code=${code}`;
}

/** Room code spaced out for screen readers, so it is read letter by letter. */
function RoomCode({ code, className }: { code: string; className: string }) {
  return (
    <p className={className}>
      <span aria-hidden="true">{code}</span>
      <span className="visually-hidden">Room code: {code.split('').join(' ')}</span>
    </p>
  );
}

function JoinQrCode({ code }: { code: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toString(joinUrl(code), { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })
      .then((svg) => {
        if (!cancelled) setSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
      })
      .catch((error: unknown) => console.error('Could not create the QR code', error));
    return () => {
      cancelled = true;
    };
  }, [code]);

  if (!src) return null;
  return (
    <img className="qr" src={src} alt={`QR code that opens the game with room code ${code}`} />
  );
}

function PlayerList({ players, showReady }: { players: PlayerState[]; showReady: boolean }) {
  if (players.length === 0) return <p>No players yet.</p>;
  return (
    <ul className="player-list">
      {players.map((player) => (
        <li key={player.id} className="player">
          <span className="player__name">{player.nickname}</span>
          {/* States use text and icon, not colour alone. */}
          {!player.connected ? (
            <span className="badge badge--offline">
              <span aria-hidden="true">⚠ </span>
              Offline, waiting to reconnect
            </span>
          ) : (
            showReady && (
              <span className={player.ready ? 'badge badge--ready' : 'badge'}>
                <span aria-hidden="true">{player.ready ? '✔ ' : '○ '}</span>
                {player.ready ? 'Ready' : 'Not ready'}
              </span>
            )
          )}
        </li>
      ))}
    </ul>
  );
}

function ScreenLobby({ room, onLeave }: { room: RoomState; onLeave: () => void }) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const start = useHostAction('game:start');
  const readyCount = room.players.filter((player) => player.ready && player.connected).length;
  const everyoneReady = room.players.length >= MIN_PLAYERS && readyCount === room.players.length;

  let status: string;
  if (room.players.length < MIN_PLAYERS) {
    status = `Waiting for players (at least ${MIN_PLAYERS}).`;
  } else if (everyoneReady) {
    status = 'Everyone is ready. You can start the game.';
  } else {
    status = `${readyCount} of ${room.players.length} players ready.`;
  }

  return (
    <section aria-labelledby="screen-lobby-heading" className="card">
      <h2 id="screen-lobby-heading" ref={headingRef} tabIndex={-1}>
        Join the game
      </h2>

      <div className="screen-join">
        <div>
          <ol className="screen-steps">
            <li>
              Open <strong>{window.location.host}</strong> on your phone, or scan the QR code.
            </li>
            <li>Enter the room code and a nickname.</li>
          </ol>
          <RoomCode code={room.code} className="screen-code" />
        </div>
        <JoinQrCode code={room.code} />
      </div>

      <h3 id="screen-players-heading">
        Players ({room.players.length}/{room.maxPlayers})
      </h3>
      <PlayerList players={room.players} showReady />

      <SettingsPanel settings={room.settings} isHost />

      <p role="status">{status}</p>

      <div className="actions">
        <button type="button" onClick={start.run} disabled={!everyoneReady || start.pending}>
          Start game
        </button>
        <button type="button" className="button-secondary" onClick={onLeave}>
          Close the screen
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

function ScreenRound({ game, deadline }: { game: GameState; deadline: number | null }) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();

  return (
    <section aria-labelledby="screen-round-heading" className="card">
      <h2 id="screen-round-heading" ref={headingRef} tabIndex={-1}>
        Round {game.round} of {game.totalRounds}
      </h2>
      <p className="screen-prompt">{game.prompt}</p>
      {deadline !== null && <Timer deadline={deadline} />}
      <p>
        Every player has different clues on their phone. Read them aloud, work out the answer
        together, and let one player send the team answer.
      </p>
    </section>
  );
}

function resultHeading(game: GameState): string {
  const result = game.lastResult;
  if (result?.correct) return '✔ Correct!';
  if (result?.answer === null) return '⏱ Time is up';
  return '✖ Not correct';
}

function ScreenResult({ game }: { game: GameState }) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const next = useHostAction('game:next');
  const result = game.lastResult;
  if (!result) return null;

  const isLastRound = game.round >= game.totalRounds;

  return (
    <section aria-labelledby="screen-result-heading" className="card">
      <h2
        id="screen-result-heading"
        ref={headingRef}
        tabIndex={-1}
        className={result.correct ? 'result result--correct' : 'result result--wrong'}
      >
        {resultHeading(game)}
      </h2>
      <p className="screen-prompt">{result.prompt}</p>

      <dl className="result-details">
        <dt>Correct answer</dt>
        <dd className="screen-answer">{result.correctAnswer}</dd>
        <dt>The team answered</dt>
        <dd>
          {result.answer === null ? 'Nothing (time ran out)' : result.answer}
          {result.answeredBy && ` (sent by ${result.answeredBy})`}
        </dd>
        <dt>Points this round</dt>
        <dd>{result.points}</dd>
        <dt>Total score</dt>
        <dd>{game.score}</dd>
      </dl>

      <button type="button" onClick={next.run} disabled={next.pending}>
        {isLastRound ? 'See final score' : 'Next round'}
      </button>
      {next.errorMessage && (
        <p className="error" role="alert">
          {next.errorMessage}
        </p>
      )}
    </section>
  );
}

function ScreenFinal({ game, onLeave }: { game: GameState; onLeave: () => void }) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const reset = useHostAction('game:reset');
  const correctCount = game.history.filter((round) => round.correct).length;

  return (
    <section aria-labelledby="screen-final-heading" className="card">
      <h2 id="screen-final-heading" ref={headingRef} tabIndex={-1}>
        Game over
      </h2>
      <p className="screen-prompt">
        Final score: <strong>{game.score}</strong>
      </p>
      <p>
        The team got {correctCount} of {game.history.length} right.
      </p>

      {/* Focusable so keyboard users can scroll the table if it is wider than the screen. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="table-wrapper" tabIndex={0} role="region" aria-labelledby="screen-history">
        <table>
          <caption id="screen-history">Round by round</caption>
          <thead>
            <tr>
              <th scope="col">Round</th>
              <th scope="col">Question</th>
              <th scope="col">Team answer</th>
              <th scope="col">Correct answer</th>
              <th scope="col">Points</th>
            </tr>
          </thead>
          <tbody>
            {game.history.map((round) => (
              <tr key={round.round}>
                <td>{round.round}</td>
                <td>{round.prompt}</td>
                <td>
                  <span aria-hidden="true">{round.correct ? '✔ ' : '✖ '}</span>
                  {round.answer ?? '–'}
                  <span className="visually-hidden">
                    {round.correct ? ' (correct)' : ' (wrong)'}
                  </span>
                </td>
                <td>{round.correctAnswer}</td>
                <td>{round.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="actions">
        <button type="button" onClick={reset.run} disabled={reset.pending}>
          Back to lobby
        </button>
        <button type="button" className="button-secondary" onClick={onLeave}>
          Close the screen
        </button>
      </div>
      {reset.errorMessage && (
        <p className="error" role="alert">
          {reset.errorMessage}
        </p>
      )}
    </section>
  );
}

/** Shown next to the game, so latecomers and players who dropped out can get back in. */
function ScreenTeam({ room }: { room: RoomState }) {
  return (
    <section aria-labelledby="screen-team-heading" className="card">
      <h3 id="screen-team-heading">Team</h3>
      <RoomCode code={room.code} className="room-code" />
      <PlayerList players={room.players} showReady={false} />
    </section>
  );
}
