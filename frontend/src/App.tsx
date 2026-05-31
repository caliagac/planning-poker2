import { useState, useEffect } from "react";
import { socket } from "./socket";
import Cards from "./components/Cards";
import Controls from "./components/Controls";
import Players from "./components/Players";
import "./App.css";

type View = "home" | "createSession" | "joinSession" | "session";
type Role = "host" | "participant" | null;

interface SessionData {
  sessionName: string;
  host: string;
  participants: string[];
}

interface VotesData {
  count: number;
  total: number;
  votes: Record<string, number | string>;
  votedUsers: string[];
}

export default function App() {
  const [view, setView] = useState<View>("home");
  const [role, setRole] = useState<Role>(null);
  const [sessionId, setSessionId] = useState("");
  const [sessionName, setSessionName] = useState("");
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [hostName, setHostName] = useState("");
  const [votes, setVotes] = useState<VotesData>({
    count: 0,
    total: 0,
    votes: {},
    votedUsers: []
  });
  const [selectedEstimate, setSelectedEstimate] = useState<number | string | null>(null);
  const [votesList, setVotesList] = useState<(number | string)[]>([]);
  const [sessionInfo, setSessionInfo] = useState<SessionData | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sid = params.get("sessionId");
    if (sid) {
      setSessionId(sid);
      setView("joinSession");
    }
  }, []);

  useEffect(() => {
    socket.on("sessionUpdated", (data: SessionData) => {
      setSessionInfo(data);
      setRevealed(false);
    });
    socket.on("votesUpdated", (data: VotesData) => {
      setVotes({
        ...data,
        votedUsers: data.votedUsers ?? Object.keys(data.votes ?? {})
      });
    });
    socket.on("revealVotes", (votes: (number | string)[]) => {
      setVotesList(votes);
      setRevealed(true);
    });
    socket.on("sessionReset", () => {
      setVotes({ count: 0, total: 0, votes: {}, votedUsers: [] });
      setVotesList([]);
      setRevealed(false);
      setSelectedEstimate(null);
    });
    socket.on("hostDisconnected", () => {
      setError("El anfitrión se desconectó. La sesión ha finalizado.");
      setTimeout(() => {
        resetSession();
      }, 2000);
    });

    return () => {
      socket.off("sessionUpdated");
      socket.off("votesUpdated");
      socket.off("revealVotes");
      socket.off("sessionReset");
      socket.off("hostDisconnected");
    };
  }, []);

  // Keep-alive mechanism - send ping every 5 minutes
  useEffect(() => {
    const keepAliveInterval = setInterval(() => {
      if (socket.connected) {
        socket.emit("ping", (response: any) => {
          if (response?.pong) {
            console.log("Keep-alive ping successful");
          }
        });
      }
    }, 5 * 60 * 1000); // 5 minutes

    return () => {
      clearInterval(keepAliveInterval);
    };
  }, []);

  // Handle reconnection
  useEffect(() => {
    const handleReconnect = () => {
      console.log("Socket reconnected");
      if (role && sessionId) {
        // Auto-rejoin session after reconnection
        if (role === "host") {
          // For host, we can't auto-rejoin as we don't store the password
          setError("Conexión perdida. Por favor, recarga la página para reconectar como anfitrión.");
        } else if (role === "participant" && user && password) {
          // For participants, try to rejoin
          socket.emit("join", { sessionId, user, password }, (response: any) => {
            if (!response.success) {
              setError("No se pudo reconectar a la sesión. " + response.error);
            } else {
              setError("");
            }
          });
        }
      }
    };

    socket.on("connect", handleReconnect);
    socket.on("reconnect", handleReconnect);

    return () => {
      socket.off("connect", handleReconnect);
      socket.off("reconnect", handleReconnect);
    };
  }, [role, sessionId, user, password]);

  const resetSession = () => {
    setView("home");
    setRole(null);
    setSessionId("");
    setSessionName("");
    setUser("");
    setPassword("");
    setHostName("");
    setVotes({ count: 0, total: 0, votes: {}, votedUsers: [] });
    setVotesList([]);
    setSessionInfo(null);
    setRevealed(false);
    setSelectedEstimate(null);
    setError("");
  };

  const handleCreateSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostName.trim() || !sessionName.trim() || !password.trim()) {
      setError("Completa todos los campos");
      return;
    }

    socket.emit("createSession", { hostName, sessionName, password }, (response: any) => {
      if (response.success) {
        setSessionId(response.sessionId);
        setRole("host");
        setView("session");
        setError("");
      } else {
        setError(response.error);
      }
    });
  };

  const handleJoinSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionId.trim() || !user.trim() || !password.trim()) {
      setError("Completa todos los campos");
      return;
    }

    socket.emit("join", { sessionId, user, password }, (response: any) => {
      if (response.success) {
        setRole("participant");
        setView("session");
        setError("");
      } else {
        setError(response.error);
      }
    });
  };

  const selectEstimate = (value: number | string) => {
    setSelectedEstimate(value);
    const voter = role === "host" ? hostName : user;
    socket.emit("vote", { sessionId, user: voter, value });
  };

  const reveal = () => {
    socket.emit("reveal", sessionId, (response: any) => {
      if (!response.success) {
        setError(response.error);
      }
    });
  };

  const resetRound = () => {
    socket.emit("reset", sessionId, (response: any) => {
      if (!response.success) {
        setError(response.error);
      }
    });
  };

  const copySessionLink = () => {
    const link = `${window.location.origin}?sessionId=${sessionId}`;
    navigator.clipboard.writeText(link);
    alert("Enlace copiado al portapapeles!");
  };

  const roleLabel = role === "host" ? "Anfitrión" : "Participante";
  const votesCount = sessionInfo?.participants.filter((participant) => votes.votedUsers.includes(participant)).length ?? 0;
  const progressPercent = sessionInfo?.participants.length
    ? Math.round((votesCount / sessionInfo.participants.length) * 100)
    : 0;
  const revealedNumericVotes = votesList.filter((vote): vote is number => typeof vote === "number");
  const averageVote =
    revealed && revealedNumericVotes.length
      ? (revealedNumericVotes.reduce((sum, vote) => sum + vote, 0) / revealedNumericVotes.length).toFixed(1)
      : null;

  if (view === "home") {
    return (
      <div className="min-h-screen flex flex-col justify-center items-center bg-linear-to-br from-blue-50 to-indigo-100 px-4">
        <div className="text-center max-w-xl">
          <h1 className="text-5xl sm:text-6xl font-extrabold text-slate-900 mb-4">🎴 Planning Poker</h1>
          <p className="text-lg sm:text-xl text-slate-600 mb-12">Crea tu sesión de estimación, comparte el enlace y vota en equipo.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <button
              onClick={() => {
                setView("createSession");
                setError("");
              }}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-4 rounded-2xl shadow-lg transition"
            >
              ✨ Crear Sesión
            </button>
            <button
              onClick={() => {
                setView("joinSession");
                setError("");
              }}
              className="w-full bg-slate-950 hover:bg-slate-800 text-white font-semibold py-4 rounded-2xl shadow-lg transition"
            >
              👥 Unirse a Sesión
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (view === "createSession") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4 py-10">
        <div className="bg-white rounded-4xl shadow-2xl p-10 max-w-xl w-full border border-slate-200">
          <h2 className="text-4xl font-bold text-slate-900 mb-6">Crear Sesión</h2>
          <form onSubmit={handleCreateSession} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Tu Nombre (Anfitrión)</label>
              <input
                type="text"
                placeholder="ej: Juan"
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                className="w-full rounded-3xl border border-slate-300 bg-slate-50 px-5 py-4 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Nombre de la Sesión</label>
              <input
                type="text"
                placeholder="ej: Sprint 25 - Planning"
                value={sessionName}
                onChange={(e) => setSessionName(e.target.value)}
                className="w-full rounded-3xl border border-slate-300 bg-slate-50 px-5 py-4 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Contraseña</label>
              <input
                type="password"
                placeholder="contraseña segura"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-3xl border border-slate-300 bg-slate-50 px-5 py-4 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                required
              />
            </div>
            {error && <div className="rounded-3xl border border-rose-200 bg-rose-50 px-5 py-4 text-rose-700">{error}</div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <button type="submit" className="w-full rounded-3xl bg-indigo-600 text-white py-4 font-semibold shadow-lg hover:bg-indigo-700 transition">Crear</button>
              <button
                type="button"
                onClick={() => {
                  setView("home");
                  setError("");
                  setHostName("");
                  setSessionName("");
                  setPassword("");
                }}
                className="w-full rounded-3xl bg-slate-200 text-slate-900 py-4 font-semibold hover:bg-slate-300 transition"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  if (view === "joinSession") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4 py-10">
        <div className="bg-white rounded-4xl shadow-2xl p-10 max-w-xl w-full border border-slate-200">
          <h2 className="text-4xl font-bold text-slate-900 mb-6">Unirse a Sesión</h2>
          <form onSubmit={handleJoinSession} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">ID de la Sesión</label>
              <input
                type="text"
                placeholder="Ej: ABC123"
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value.toUpperCase())}
                className="w-full rounded-3xl border border-slate-300 bg-slate-50 px-5 py-4 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 uppercase"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Tu Nombre</label>
              <input
                type="text"
                placeholder="Ej: Juan"
                value={user}
                onChange={(e) => setUser(e.target.value)}
                className="w-full rounded-3xl border border-slate-300 bg-slate-50 px-5 py-4 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Contraseña</label>
              <input
                type="password"
                placeholder="Contraseña de la sesión"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-3xl border border-slate-300 bg-slate-50 px-5 py-4 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                required
              />
            </div>
            {error && <div className="rounded-3xl border border-rose-200 bg-rose-50 px-5 py-4 text-rose-700">{error}</div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <button type="submit" className="w-full rounded-3xl bg-slate-950 text-white py-4 font-semibold shadow-lg hover:bg-slate-800 transition">Entrar</button>
              <button
                type="button"
                onClick={() => {
                  setView("home");
                  setError("");
                  setSessionId("");
                  setUser("");
                  setPassword("");
                }}
                className="w-full rounded-3xl bg-slate-200 text-slate-900 py-4 font-semibold hover:bg-slate-300 transition"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  if (!sessionInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
        <div className="text-slate-600 text-lg">Conectando...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-100 via-slate-50 to-indigo-100 py-8 px-4">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="rounded-4xl border border-slate-200 bg-white/95 p-8 shadow-[0_30px_80px_rgba(15,23,42,0.08)] backdrop-blur-sm">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-3 rounded-full bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
                Sesión activa
              </div>
              <div>
                <h1 className="text-4xl font-bold tracking-tight text-slate-900">
                  {sessionInfo.sessionName}</h1>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-3xl bg-slate-50 px-5 py-4 text-sm text-slate-600 shadow-sm">{sessionInfo.participants.length} participantes</div>
                <div className="rounded-3xl bg-slate-50 px-5 py-4 text-sm text-slate-600 shadow-sm">{votesCount} de {sessionInfo.participants.length} votos registrados</div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-4xl border border-slate-200 bg-slate-950 px-5 py-4 text-white shadow-xl sm:w-auto">
              <div>
                <p className="font-semibold">
                  {role === "host" ? `${sessionInfo.host}` : `${user}`}
                </p>
                <p className="text-base">
                  {roleLabel}
                  </p>
              </div>
              <div className="rounded-full bg-slate-800 p-3 text-xl">👤</div>
            </div>
          </div>
        </header>

        <main className="grid gap-6 xl:grid-cols-[360px_1fr]">
          <section className="rounded-4xl border border-slate-200 bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.06)]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Participantes</h2>
                <p className="mt-1 text-sm text-slate-500">{votesCount} de {sessionInfo.participants.length} votos registrados</p>
              </div>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-700">{progressPercent}%</span>
            </div>
            <div className="mt-6">
              <Players
                participants={sessionInfo.participants}
                votes={votes.votes}
                revealed={revealed}
                votedUsers={votes.votedUsers}
                hostName={sessionInfo.host}
              />
            </div>
            <div className="mt-6 rounded-3xl bg-slate-50 p-4 text-sm text-slate-500">
              Esperando a que todos seleccionen su voto para revelar.
            </div>
          </section>

          <section className="rounded-4xl border border-slate-200 bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.06)]">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600">
                  {role === "host" ? "Control de sesión" : "Selecciona tu voto"}
                </p>
                <p className="mt-2 text-slate-600">{role === "host" ? "Comparte el enlace con tu equipo y espera los votos." : "Elige el esfuerzo estimado para esta historia."}</p>
              </div>
              {role === "host" && (
                <button
                  type="button"
                  onClick={copySessionLink}
                  className="rounded-3xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-indigo-700"
                >
                  Copiar enlace
                </button>
              )}
            </div>

            {role === "participant" ? (
              <>
                <Cards
                  onSelect={selectEstimate}
                  disabled={revealed}
                  selectedValue={selectedEstimate}
                />

                <div className="mt-6">
                  <p className="text-sm text-slate-500">¿No estás seguro? Usa "?" o toma un ☕.</p>
                </div>
              </>
            ) : (
              <div className="rounded-4xl bg-slate-50 p-6 text-slate-600 text-sm">
                Usa el enlace para invitar participantes y controla la revelación desde abajo.
              </div>
            )}

            {role === "host" && (
              <div className="mt-6">
                <Controls onReveal={reveal} onReset={resetRound} isHost={true} revealed={revealed} />
              </div>
            )}
          </section>
        </main>

        {revealed && (
          <section className="rounded-4xl border border-slate-200 bg-slate-50 p-6 shadow-[0_20px_60px_rgba(15,23,42,0.05)]">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-2xl font-bold text-slate-900">Votos Revelados</h2>
              {averageVote && (
                <div className="rounded-3xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 shadow-sm">
                  Promedio: {averageVote}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {votesList.map((vote, idx) => (
                <div key={idx} className="rounded-3xl bg-white p-5 text-center text-xl font-bold text-indigo-700 shadow-sm">
                  {vote}
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="rounded-4xl border border-slate-200 bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.05)]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-slate-900">El voto es confidencial hasta que todos hayan votado.</p>
            </div>
            <button
              onClick={() => resetSession()}
              className="rounded-3xl bg-rose-600 px-6 py-4 text-sm font-semibold text-white shadow-lg transition hover:bg-rose-700"
            >
              Salir de la sesión
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
