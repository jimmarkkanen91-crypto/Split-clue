import { useEffect, useRef, useState } from 'react';
import {
  ROUND_CHOICES,
  SECONDS_CHOICES,
  type GameSettings,
  type QuizPackSummary,
  type Result,
} from '../../../server/src/events';
import { fetchPacks } from '../api';
import { ACK_TIMEOUT_MS, errorMessages, type ErrorKey } from '../errors';
import { socket } from '../socket';

interface Props {
  settings: GameSettings;
  isHost: boolean;
}

const NO_TIMER = 'off';

function formatSeconds(seconds: number | null): string {
  if (seconds === null) return 'No timer';
  if (seconds % 60 === 0) return `${seconds / 60} ${seconds === 60 ? 'minute' : 'minutes'}`;
  return `${seconds} seconds`;
}

/** Loads the quiz packs once. Returns null while loading and [] on error. */
function usePacks() {
  const [packs, setPacks] = useState<QuizPackSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchPacks(controller.signal)
      .then(setPacks)
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error(error);
        setFailed(true);
        setPacks([]);
      });
    return () => controller.abort();
  }, []);

  return { packs, failed };
}

export function SettingsPanel({ settings, isHost }: Props) {
  const { packs, failed } = usePacks();
  const [error, setError] = useState<ErrorKey | null>(null);
  // The host's choice is shown at once, before the server confirms it. The selects are never
  // disabled while waiting: a disabled element loses focus, so a keyboard user could only step
  // one option with the arrow keys before focus jumped away.
  const [draft, setDraft] = useState(settings);
  const inFlight = useRef(0);
  const latest = useRef(settings);

  // Follow the server's settings, unless the host is in the middle of changing them.
  useEffect(() => {
    latest.current = settings;
    if (inFlight.current === 0) setDraft(settings);
  }, [settings]);

  const shown = isHost ? draft : settings;
  const pack = packs?.find((candidate) => candidate.id === shown.packId);
  const packTitle = pack?.title ?? shown.packId;
  // The game never has more rounds than the pack has questions.
  const effectiveRounds = pack ? Math.min(shown.rounds, pack.questionCount) : shown.rounds;

  function update(change: Partial<GameSettings>) {
    setError(null);
    setDraft((current) => ({ ...current, ...change }));
    inFlight.current += 1;
    socket
      .timeout(ACK_TIMEOUT_MS)
      .emit('room:settings', change, (timedOut: Error | null, result: Result<null>) => {
        inFlight.current -= 1;
        if (timedOut) setError('TIMEOUT');
        else if (!result.ok) setError(result.error);
        else return;
        // Go back to what the server has, so the screen never shows a setting that is not used.
        if (inFlight.current === 0) setDraft(latest.current);
      });
  }

  if (!isHost) {
    return (
      <section aria-labelledby="settings-heading" className="settings">
        <h3 id="settings-heading">Game settings</h3>
        {/* Polite, so other players hear when the host changes something. */}
        <dl className="result-details" aria-live="polite">
          <dt>Quiz pack</dt>
          <dd>{packTitle}</dd>
          <dt>Rounds</dt>
          <dd>{effectiveRounds}</dd>
          <dt>Time per round</dt>
          <dd>{formatSeconds(shown.roundSeconds)}</dd>
        </dl>
        <p className="hint">Only the host can change the settings.</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="settings-heading" className="settings">
      <h3 id="settings-heading">Game settings</h3>

      <div className="field">
        <label htmlFor="setting-pack">Quiz pack</label>
        <select
          id="setting-pack"
          value={shown.packId}
          disabled={!packs || packs.length === 0}
          onChange={(e) => update({ packId: e.target.value })}
          aria-describedby="setting-pack-hint"
        >
          {/* Keeps the current value visible while the list is loading or failed. */}
          {!pack && <option value={shown.packId}>{packTitle}</option>}
          {packs?.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>
              {candidate.title} ({candidate.questionCount} questions)
            </option>
          ))}
        </select>
        <p id="setting-pack-hint" className="hint">
          {failed
            ? 'The list of quiz packs could not be loaded. The current pack is still used.'
            : (pack?.description ?? 'Loading quiz packs…')}
        </p>
      </div>

      <div className="field">
        <label htmlFor="setting-rounds">Rounds</label>
        <select
          id="setting-rounds"
          value={shown.rounds}
          onChange={(e) => update({ rounds: Number(e.target.value) })}
          aria-describedby="setting-rounds-hint"
        >
          {ROUND_CHOICES.map((rounds) => (
            <option
              key={rounds}
              value={rounds}
              disabled={pack ? rounds > pack.questionCount : false}
            >
              {rounds}
            </option>
          ))}
        </select>
        <p id="setting-rounds-hint" className="hint">
          {pack
            ? `This pack has ${pack.questionCount} questions, so a game has at most ${pack.questionCount} rounds.`
            : 'One question per round.'}
        </p>
      </div>

      <div className="field">
        <label htmlFor="setting-time">Time per round</label>
        <select
          id="setting-time"
          value={shown.roundSeconds ?? NO_TIMER}
          onChange={(e) =>
            update({ roundSeconds: e.target.value === NO_TIMER ? null : Number(e.target.value) })
          }
          aria-describedby="setting-time-hint"
        >
          {SECONDS_CHOICES.map((seconds) => (
            <option key={seconds} value={seconds}>
              {formatSeconds(seconds)}
            </option>
          ))}
          <option value={NO_TIMER}>{formatSeconds(null)}</option>
        </select>
        <p id="setting-time-hint" className="hint">
          No timer gives the team as long as it needs. Answering quickly gives bonus points only
          when the timer is on.
        </p>
      </div>

      {error && (
        <p className="error" role="alert">
          <span aria-hidden="true">✖ </span>
          {errorMessages[error]}
        </p>
      )}
    </section>
  );
}
