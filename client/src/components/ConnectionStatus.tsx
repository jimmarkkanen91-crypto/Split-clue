export type Status = 'connecting' | 'connected' | 'disconnected';

const statusText: Record<Status, string> = {
  connecting: 'Connecting to server…',
  connected: 'Connected',
  disconnected: 'Disconnected',
};

const statusIcon: Record<Status, string> = {
  connecting: '…',
  connected: '✔',
  disconnected: '✖',
};

// Status is shown with text and an icon, never colour alone.
export function ConnectionStatus({ status }: { status: Status }) {
  return (
    <p role="status" className={`status status--${status}`}>
      <span aria-hidden="true">{statusIcon[status]}</span>
      {statusText[status]}
    </p>
  );
}
