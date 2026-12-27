import { useState } from 'react';
import type { Result } from '../../server/src/events';
import { socket } from './socket';
import { ACK_TIMEOUT_MS, errorMessages, type ErrorKey } from './errors';

type HostEvent = 'game:start' | 'game:next' | 'game:reset';

/** Sends a host action to the server and tracks pending state and errors. */
export function useHostAction(event: HostEvent) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);

  function run() {
    if (!socket.connected) return setError('OFFLINE');
    setError(null);
    setPending(true);
    const onAck = (timedOut: Error | null, result: Result<null>) => {
      setPending(false);
      if (timedOut) return setError('TIMEOUT');
      if (!result.ok) setError(result.error);
    };

    // Spelled out per event so Socket.IO can type-check each call.
    const timed = socket.timeout(ACK_TIMEOUT_MS);
    if (event === 'game:start') timed.emit('game:start', onAck);
    else if (event === 'game:next') timed.emit('game:next', onAck);
    else timed.emit('game:reset', onAck);
  }

  return { run, pending, errorMessage: error ? errorMessages[error] : null };
}
