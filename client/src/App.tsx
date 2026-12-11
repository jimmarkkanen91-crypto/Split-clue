import { useEffect, useState } from 'react';
import { socket } from './socket';

type Status = 'connecting' | 'connected' | 'disconnected';

const statusText: Record<Status, string> = {
  connecting: 'Connecting to server…',
  connected: 'Connected',
  disconnected: 'Disconnected',
};

export default function App() {
  const [status, setStatus] = useState<Status>('connecting');
  const [playerCount, setPlayerCount] = useState(0);
  const [latency, setLatency] = useState<number | null>(null);

  useEffect(() => {
    const onConnect = () => setStatus('connected');
    const onDisconnect = () => setStatus('disconnected');

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('server:playerCount', setPlayerCount);
    socket.connect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('server:playerCount', setPlayerCount);
      socket.disconnect();
    };
  }, []);

  function measureLatency() {
    const sentAt = Date.now();
    socket.emit('client:ping', () => setLatency(Date.now() - sentAt));
  }

  return (
    <main className="container">
      <h1>Split Clue</h1>
      <p>Real-time connection check (Sprint 1).</p>

      {/* Status is shown with text and an icon, never colour alone. */}
      <section aria-labelledby="status-heading" className="card">
        <h2 id="status-heading">Server status</h2>
        <p role="status" aria-live="polite" className={`status status--${status}`}>
          <span aria-hidden="true" className="status__icon">
            {status === 'connected' ? '✔' : status === 'connecting' ? '…' : '✖'}
          </span>
          {statusText[status]}
        </p>
        <p>
          Connected browsers: <strong>{playerCount}</strong>
        </p>
        <button type="button" onClick={measureLatency} disabled={status !== 'connected'}>
          Measure latency
        </button>
        {latency !== null && <p aria-live="polite">Round trip: {latency} ms</p>}
      </section>
    </main>
  );
}
