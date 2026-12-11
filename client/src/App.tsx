import { useEffect, useRef, useState } from 'react';
import type { JoinedRoom, RoomState } from '../../server/src/events';
import { socket } from './socket';
import { ConnectionStatus, type Status } from './components/ConnectionStatus';
import { HomeView } from './components/HomeView';
import { LobbyView } from './components/LobbyView';

export default function App() {
  const [status, setStatus] = useState<Status>('connecting');
  const [session, setSession] = useState<JoinedRoom | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Lets the socket handlers read the latest value without re-subscribing.
  const inRoomRef = useRef(false);

  useEffect(() => {
    inRoomRef.current = session !== null;
  }, [session]);

  useEffect(() => {
    const onConnect = () => setStatus('connected');

    const onDisconnect = () => {
      setStatus('disconnected');
      // The server removes players on disconnect. Rejoining the same room comes in sprint 2.
      if (inRoomRef.current) setNotice('You lost the connection and left the room.');
      setSession(null);
    };

    const onRoomState = (room: RoomState) => {
      setSession((current) =>
        current && current.room.code === room.code ? { ...current, room } : current,
      );
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onRoomState);
    socket.connect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onRoomState);
      socket.disconnect();
    };
  }, []);

  function handleJoined(joined: JoinedRoom) {
    setNotice(null);
    setSession(joined);
  }

  function leaveRoom() {
    socket.emit('room:leave');
    setSession(null);
    setNotice('You left the room.');
  }

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <main id="main" className="container">
        <h1>Split Clue</h1>
        <ConnectionStatus status={status} />
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}

        {session ? (
          <LobbyView room={session.room} playerId={session.playerId} onLeave={leaveRoom} />
        ) : (
          <HomeView connected={status === 'connected'} onJoined={handleJoined} />
        )}
      </main>
    </>
  );
}
