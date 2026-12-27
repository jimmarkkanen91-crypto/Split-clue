import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { FragmentsMessage, GameState, PlayerState, Result } from '../../../server/src/events';
import { ACK_TIMEOUT_MS, ANSWER_MAX_LENGTH, errorMessages, type ErrorKey } from '../errors';
import { socket } from '../socket';
import { useHostAction } from '../useHostAction';
import { Timer } from './Timer';

interface Props {
  game: GameState;
  /** Local time when the round ends, or null without a timer. */
  deadline: number | null;
  fragments: FragmentsMessage | null;
  isHost: boolean;
  roomCode: string;
  players: PlayerState[];
  playerId: string;
  onLeave: () => void;
}

/** Moves focus to the heading when a view opens, so the change is clear without seeing it. */
function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return ref;
}

export function GameView(props: Props) {
  const { game } = props;
  // A new key per round and phase remounts the view, which resets the form and moves focus.
  const key = `${game.phase}-${game.round}`;

  let view;
  if (game.phase === 'round') view = <RoundView key={key} {...props} />;
  else if (game.phase === 'result') view = <ResultView key={key} {...props} />;
  else view = <FinalView key={key} {...props} />;

  return (
    <>
      {view}
      <TeamList roomCode={props.roomCode} players={props.players} playerId={props.playerId} />
    </>
  );
}

interface TeamListProps {
  roomCode: string;
  players: PlayerState[];
  playerId: string;
}

/** Shows who is in the game, so the team knows when someone has lost the connection. */
function TeamList({ roomCode, players, playerId }: TeamListProps) {
  return (
    <section aria-labelledby="team-heading" className="card team">
      <h3 id="team-heading">Team</h3>
      {/* Needed to get back in after closing the tab, together with the nickname. */}
      <p>
        Room code: <strong className="room-code--small">{roomCode}</strong>
        <span className="visually-hidden"> ({roomCode.split('').join(' ')})</span>
      </p>
      <ul className="team__list">
        {players.map((player) => (
          <li key={player.id}>
            {player.nickname}
            {player.id === playerId && ' (you)'}
            {player.isHost && ' (host)'}
            {/* Offline is shown with text and icon, not colour alone. */}
            {!player.connected && (
              <span className="badge badge--offline">
                {' '}
                <span aria-hidden="true">⚠ </span>
                offline, waiting to reconnect
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function RoundView({ game, deadline, fragments }: Props) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState<ErrorKey | null>(null);
  const [pending, setPending] = useState(false);

  const myFragments = fragments?.round === game.round ? fragments.fragments : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = answer.trim();
    if (!trimmed) return setError('INVALID_ANSWER');

    setError(null);
    setPending(true);
    socket
      .timeout(ACK_TIMEOUT_MS)
      .emit('game:answer', { answer: trimmed }, (timedOut: Error | null, result: Result<null>) => {
        setPending(false);
        if (timedOut) return setError('TIMEOUT');
        if (!result.ok) setError(result.error);
      });
  }

  return (
    <section aria-labelledby="round-heading" className="card">
      <h2 id="round-heading" ref={headingRef} tabIndex={-1}>
        Round {game.round} of {game.totalRounds}
      </h2>
      <p className="prompt">{game.prompt}</p>

      {deadline !== null && <Timer deadline={deadline} />}

      <h3>Your clues</h3>
      {myFragments ? (
        <ul className="fragments">
          {myFragments.map((fragment, index) => (
            <li key={`${index}-${fragment}`}>{fragment}</li>
          ))}
        </ul>
      ) : (
        <p>Loading your clues…</p>
      )}
      <p className="hint">
        The others have different clues. Read yours aloud and work out the answer together.
      </p>

      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="answer">
            Team answer <span className="required">(required)</span>
          </label>
          <input
            id="answer"
            name="answer"
            autoComplete="off"
            maxLength={ANSWER_MAX_LENGTH}
            required
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'answer-hint answer-error' : 'answer-hint'}
          />
          <p id="answer-hint" className="hint">
            Agree first. The first answer sent counts for the whole team.
          </p>
          {error && (
            <p id="answer-error" className="error" role="alert">
              <span aria-hidden="true">✖ </span>
              {errorMessages[error]}
            </p>
          )}
        </div>
        <button type="submit" disabled={pending}>
          Send team answer
        </button>
      </form>
    </section>
  );
}

function ResultView({ game, isHost }: Props) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const next = useHostAction('game:next');
  const result = game.lastResult;
  if (!result) return null;

  const isLastRound = game.round >= game.totalRounds;
  let heading: string;
  if (result.correct) heading = '✔ Correct!';
  else if (result.answer === null) heading = '⏱ Time is up';
  else heading = '✖ Not correct';

  return (
    <section aria-labelledby="result-heading" className="card">
      <h2
        id="result-heading"
        ref={headingRef}
        tabIndex={-1}
        className={result.correct ? 'result result--correct' : 'result result--wrong'}
      >
        {heading}
      </h2>
      <p className="prompt">{result.prompt}</p>

      <dl className="result-details">
        <dt>Your team answered</dt>
        <dd>
          {result.answer === null ? 'Nothing (time ran out)' : result.answer}
          {result.answeredBy && ` (sent by ${result.answeredBy})`}
        </dd>
        <dt>Correct answer</dt>
        <dd>{result.correctAnswer}</dd>
        <dt>Points this round</dt>
        <dd>{result.points}</dd>
        <dt>Total score</dt>
        <dd>{game.score}</dd>
      </dl>

      {isHost ? (
        <button type="button" onClick={next.run} disabled={next.pending}>
          {isLastRound ? 'See final score' : 'Next round'}
        </button>
      ) : (
        <p role="status">Waiting for the host to continue…</p>
      )}
      {next.errorMessage && (
        <p className="error" role="alert">
          {next.errorMessage}
        </p>
      )}
    </section>
  );
}

function FinalView({ game, isHost, onLeave }: Props) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const reset = useHostAction('game:reset');
  const correctCount = game.history.filter((round) => round.correct).length;

  return (
    <section aria-labelledby="final-heading" className="card">
      <h2 id="final-heading" ref={headingRef} tabIndex={-1}>
        Game over
      </h2>
      <p className="final-score">
        Final score: <strong>{game.score}</strong>
      </p>
      <p>
        Your team got {correctCount} of {game.history.length} right.
      </p>

      {/* On narrow screens the table scrolls sideways. tabIndex lets keyboard users focus the
          region and scroll it with the arrow keys (WCAG 2.1.1). */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="table-wrapper" tabIndex={0} role="region" aria-labelledby="history-caption">
        <table>
          <caption id="history-caption">Round by round</caption>
          <thead>
            <tr>
              <th scope="col">Round</th>
              <th scope="col">Team answer</th>
              <th scope="col">Correct answer</th>
              <th scope="col">Result</th>
              <th scope="col">Points</th>
            </tr>
          </thead>
          <tbody>
            {game.history.map((round) => (
              <tr key={round.round}>
                <td>{round.round}</td>
                <td>{round.answer ?? '–'}</td>
                <td>{round.correctAnswer}</td>
                <td>{round.correct ? '✔ Correct' : '✖ Wrong'}</td>
                <td>{round.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="actions">
        {isHost ? (
          <button type="button" onClick={reset.run} disabled={reset.pending}>
            Back to lobby
          </button>
        ) : (
          <p role="status">Waiting for the host to go back to the lobby…</p>
        )}
        <button type="button" className="button-secondary" onClick={onLeave}>
          Leave room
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
