import { useState, useEffect } from "react";
import { socket } from "./socket";
import Cards from "./components/Cards";
import Players from "./components/Players";
import Controls from "./components/Controls";

export default function App() {
  const [sessionId, setSessionId] = useState("");
  const [user, setUser] = useState("");
  const [joined, setJoined] = useState(false);
  const [votes, setVotes] = useState({});
  const [users, setUsers] = useState([]);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    socket.on("votesUpdated", (data) => setVotes(data));
    socket.on("usersUpdated", (data) => setUsers(data));
    socket.on("revealVotes", () => setRevealed(true));
  }, []);

  const joinSession = () => {
    socket.emit("join", { sessionId, user });
    setJoined(true);
  };

  const sendVote = (value) => {
    socket.emit("vote", { sessionId, user, value });
  };

  const reveal = () => {
    socket.emit("reveal", sessionId);
  };

  const reset = () => {
    socket.emit("reset", sessionId);
    setRevealed(false);
  };

  if (!joined) {
    return (
      <div style={{ padding: 40 }}>
        <h2>Unirse a sesión</h2>
        <input placeholder="ID sesión" onChange={(e) => setSessionId(e.target.value)} />
        <input placeholder="Tu nombre" onChange={(e) => setUser(e.target.value)} />
        <button onClick={joinSession}>Entrar</button>
      </div>
    );
  }

  return (
    <div style={{ padding: 40 }}>
      <h2>Sesión: {sessionId}</h2>
      <Players users={users} votes={votes} revealed={revealed} />
      <Cards onVote={sendVote} disabled={revealed} selectedValue={null} />
      <Controls onReveal={reveal} onReset={reset} />
    </div>
  );
}