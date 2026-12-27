import { useRef, useState, type FormEvent } from 'react';
import type { Result, ResumedSession } from '../../../server/src/events';
import { socket } from '../socket';
import {
  ACK_TIMEOUT_MS,
  CODE_LENGTH,
  NICKNAME_MAX,
  NICKNAME_MIN,
  errorField,
  errorMessages,
  type ErrorKey,
} from '../errors';

interface Props {
  connected: boolean;
  onJoined: (joined: ResumedSession) => void;
}

function codeFromUrl(): string {
  const code = new URLSearchParams(window.location.search).get('code') ?? '';
  return code.trim().toUpperCase().slice(0, CODE_LENGTH);
}

export function HomeView({ connected, onJoined }: Props) {
  const [nickname, setNickname] = useState('');
  // The QR code on the big screen links to /?code=ABCDE, so the code is already filled in.
  const [code, setCode] = useState(codeFromUrl);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [pending, setPending] = useState(false);
  const nicknameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  const field = error ? errorField[error] : undefined;
  const nicknameError = field === 'nickname' ? errorMessages[error!] : null;
  const codeError = field === 'code' ? errorMessages[error!] : null;
  const formError = error && !field ? errorMessages[error] : null;

  function showError(key: ErrorKey) {
    setError(key);
    const target = errorField[key];
    if (target === 'nickname') nicknameRef.current?.focus();
    if (target === 'code') codeRef.current?.focus();
  }

  function validNickname(): boolean {
    const trimmed = nickname.trim();
    if (trimmed.length < NICKNAME_MIN || trimmed.length > NICKNAME_MAX) {
      showError('INVALID_NICKNAME');
      return false;
    }
    return true;
  }

  function handleResult(timedOut: Error | null, result: Result<ResumedSession>) {
    setPending(false);
    if (timedOut) return showError('TIMEOUT');
    if (!result.ok) return showError(result.error);
    onJoined(result.data);
  }

  function createRoom() {
    setError(null);
    if (!connected) return showError('OFFLINE');
    if (!validNickname()) return;

    setPending(true);
    socket.timeout(ACK_TIMEOUT_MS).emit('room:create', { nickname: nickname.trim() }, handleResult);
  }

  function createScreenRoom() {
    setError(null);
    if (!connected) return showError('OFFLINE');

    setPending(true);
    socket.timeout(ACK_TIMEOUT_MS).emit('screen:create', handleResult);
  }

  function joinRoom(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!connected) return showError('OFFLINE');
    if (!validNickname()) return;
    if (code.trim().length !== CODE_LENGTH) return showError('INVALID_CODE');

    setPending(true);
    socket
      .timeout(ACK_TIMEOUT_MS)
      .emit('room:join', { code: code.trim(), nickname: nickname.trim() }, handleResult);
  }

  return (
    <section aria-labelledby="home-heading" className="card">
      <h2 id="home-heading">Play</h2>

      <form onSubmit={joinRoom} noValidate>
        <div className="field">
          <label htmlFor="nickname">
            Nickname <span className="required">(required)</span>
          </label>
          <input
            ref={nicknameRef}
            id="nickname"
            name="nickname"
            autoComplete="nickname"
            maxLength={NICKNAME_MAX}
            required
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            aria-invalid={nicknameError ? true : undefined}
            aria-describedby={nicknameError ? 'nickname-hint nickname-error' : 'nickname-hint'}
          />
          <p id="nickname-hint" className="hint">
            {NICKNAME_MIN}-{NICKNAME_MAX} characters.
          </p>
          {nicknameError && (
            <p id="nickname-error" className="error" role="alert">
              <span aria-hidden="true">✖ </span>
              {nicknameError}
            </p>
          )}
        </div>

        <fieldset className="field">
          <legend>Join a room</legend>
          <label htmlFor="code">Room code</label>
          <input
            ref={codeRef}
            id="code"
            name="code"
            className="code-input"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={CODE_LENGTH}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            aria-invalid={codeError ? true : undefined}
            aria-describedby={codeError ? 'code-hint code-error' : 'code-hint'}
          />
          <p id="code-hint" className="hint">
            {CODE_LENGTH} characters, shown on the screen of every player in the room. Lost your
            connection? Use the same code and nickname within 60 seconds to get your place back.
          </p>
          {codeError && (
            <p id="code-error" className="error" role="alert">
              <span aria-hidden="true">✖ </span>
              {codeError}
            </p>
          )}
          <button type="submit" disabled={pending}>
            Join room
          </button>
        </fieldset>

        <p className="divider">or</p>

        <button type="button" className="button-secondary" onClick={createRoom} disabled={pending}>
          Create a new room
        </button>

        <div className="screen-option">
          <button
            type="button"
            className="button-secondary"
            onClick={createScreenRoom}
            disabled={pending}
            aria-describedby="screen-option-hint"
          >
            Create a room for a big screen
          </button>
          <p id="screen-option-hint" className="hint">
            For a classroom: this screen runs the game and shows the question, but never the clues.
            Everyone plays on their own phone. No nickname needed.
          </p>
        </div>

        {formError && (
          <p className="error" role="alert">
            <span aria-hidden="true">✖ </span>
            {formError}
          </p>
        )}
      </form>
    </section>
  );
}
