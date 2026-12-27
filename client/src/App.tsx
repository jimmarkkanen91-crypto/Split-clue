import { useEffect, useState } from 'react';
import type {
  FragmentsMessage,
  GameState,
  Result,
  ResumedSession,
  RoomState,
} from '../../server/src/events';
import { ACK_TIMEOUT_MS } from './errors';
import { clearToken, loadToken, saveToken } from './session';
import { socket } from './socket';
import { ConnectionStatus, type Status } from './components/ConnectionStatus';
import { GameView } from './components/GameView';
import { HomeView } from './components/HomeView';
import { HowToPlay } from './components/HowToPlay';
import { LobbyView } from './components/LobbyView';
import { ScreenView } from './components/ScreenView';

interface Session {
  room: RoomState;
  playerId: string;
}

interface LocalGame {
  state: GameState;
  /** Local time when the round ends. Built from remainingMs, so client and server clocks may differ. */
  deadline: number | null;
}

function toLocalGame(state: GameState): LocalGame {
  return {
    state,
    deadline: state.remainingMs === null ? null : Date.now() + state.remainingMs,
  };
}

export default function App() {
  const [status, setStatus] = useState<Status>('connecting');
  const [session, setSession] = useState<Session | null>(null);
  const [game, setGame] = useState<LocalGame | null>(null);
  const [fragments, setFragments] = useState<FragmentsMessage | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // True while the app tries to get back into a room after a reload or a lost connection.
  const [resuming, setResuming] = useState(() => loadToken() !== null);

  useEffect(() => {
    const clearRoom = () => {
      setSession(null);
      setGame(null);
      setFragments(null);
    };

    const onResumed = (timedOut: Error | null, result: Result<ResumedSession>) => {
      setResuming(false);
      if (timedOut) {
        setNotice('The server did not answer. Reload the page to try again.');
        return;
      }
      if (!result.ok) {
        clearToken();
        clearRoom();
        setNotice('Your place in the room has expired. Join again with the room code.');
        return;
      }

      const data = result.data;
      saveToken(data.token);
      setSession({ room: data.room, playerId: data.playerId });
      setGame(data.game ? toLocalGame(data.game) : null);
      setFragments(data.fragments);
      setNotice(null);
    };

    const onConnect = () => {
      setStatus('connected');
      const token = loadToken();
      if (!token) {
        setResuming(false);
        return;
      }
      setResuming(true);
      socket.timeout(ACK_TIMEOUT_MS).emit('session:resume', { token }, onResumed);
    };

    const onDisconnect = (reason: string) => {
      setStatus('disconnected');
      if (reason === 'io server disconnect') {
        // The server closes this connection when the same player connects from another tab.
        clearToken();
        clearRoom();
        setNotice('The game was opened in another tab, so this tab left the room.');
        return;
      }
      // Socket.IO reconnects by itself. onConnect then resumes the session.
      if (loadToken()) setNotice('Connection lost. Trying to get you back into the room…');
    };

    const onRoomState = (room: RoomState) => {
      setSession((current) =>
        current && current.room.code === room.code ? { ...current, room } : current,
      );
    };

    const onGameState = (state: GameState | null) => {
      if (!state) {
        setGame(null);
        setFragments(null);
        return;
      }
      setGame(toLocalGame(state));
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onRoomState);
    socket.on('game:state', onGameState);
    socket.on('game:fragments', setFragments);
    socket.connect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onRoomState);
      socket.off('game:state', onGameState);
      socket.off('game:fragments', setFragments);
      socket.disconnect();
    };
  }, []);

  function handleJoined(joined: ResumedSession) {
    saveToken(joined.token);
    setNotice(null);
    setSession({ room: joined.room, playerId: joined.playerId });
    // Set when the player takes their place back in a running game.
    setGame(joined.game ? toLocalGame(joined.game) : null);
    setFragments(joined.fragments);
  }

  function leaveRoom() {
    socket.emit('room:leave');
    clearToken();
    setSession(null);
    setGame(null);
    setFragments(null);
    setNotice('You left the room.');
  }

  const isHost = session?.room.players.some((p) => p.id === session.playerId && p.isHost) ?? false;
  const isScreen = session !== null && session.room.screen?.id === session.playerId;

  let view;
  if (session && isScreen) {
    view = (
      <ScreenView
        room={session.room}
        game={game?.state ?? null}
        deadline={game?.deadline ?? null}
        onLeave={leaveRoom}
      />
    );
  } else if (!session) {
    view = resuming ? (
      <p className="card" role="status">
        Getting you back into the room…
      </p>
    ) : (
      <>
        <HomeView connected={status === 'connected'} onJoined={handleJoined} />
        <HowToPlay />
      </>
    );
  } else if (game) {
    view = (
      <GameView
        game={game.state}
        deadline={game.deadline}
        fragments={fragments}
        isHost={isHost}
        roomCode={session.room.code}
        players={session.room.players}
        playerId={session.playerId}
        onLeave={leaveRoom}
      />
    );
  } else {
    view = <LobbyView room={session.room} playerId={session.playerId} onLeave={leaveRoom} />;
  }

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <main id="main" className={isScreen ? 'container container--screen' : 'container'}>
        <h1>Split Clue</h1>
        <ConnectionStatus status={status} />
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {view}
      </main>
    </>
  );
}
