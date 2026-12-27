/** Short rules on the start page. A native <details> works with keyboard and screen readers. */
export function HowToPlay() {
  return (
    <details className="card how-to-play">
      <summary>How to play</summary>
      <ol>
        <li>One player creates a room and shares the room code. The others join with the code.</li>
        <li>Everyone sees the same question, but each player gets different clues.</li>
        <li>Read your clues aloud and work out the answer together.</li>
        <li>When the team agrees, one player sends the answer. It counts for the whole team.</li>
      </ol>
      <p>
        Lost the connection? Reload the page, or join again with the same room code and nickname
        within 60 seconds.
      </p>
    </details>
  );
}
