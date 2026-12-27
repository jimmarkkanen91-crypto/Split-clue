import { useEffect, useState } from 'react';

interface Props {
  /** Local time (Date.now()) when the round ends. */
  deadline: number;
}

const LOW_TIME_SECONDS = 10;

function format(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Screen readers hear a few warnings instead of every second, which would be noise. */
function warningFor(seconds: number): string {
  if (seconds === 0) return 'Time is up.';
  if (seconds <= LOW_TIME_SECONDS) return `${LOW_TIME_SECONDS} seconds left.`;
  if (seconds <= 30) return '30 seconds left.';
  return '';
}

export function Timer({ deadline }: Props) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  const low = seconds <= LOW_TIME_SECONDS;

  return (
    <div className="timer">
      <p className={low ? 'timer__value timer__value--low' : 'timer__value'}>
        Time left: <span role="timer">{format(seconds)}</span>
        {/* Low time is shown with text as well as colour. */}
        {low && <span className="timer__flag"> (hurry!)</span>}
      </p>
      <p aria-live="polite" className="visually-hidden">
        {warningFor(seconds)}
      </p>
    </div>
  );
}
