interface PlayersProps {
  participants: string[];
  votes: Record<string, number | string>;
  revealed: boolean;
  votedUsers: string[];
  hostName: string;
}

export default function Players({ participants, votes, revealed, votedUsers, hostName }: PlayersProps) {
  return (
    <div className="space-y-3">
      {participants.map((participant) => {
        const hasVoted = votedUsers.includes(participant);
        const voteValue = votes[participant];
        return (
          <div key={participant} className="flex items-center justify-between rounded-3xl bg-slate-50 px-4 py-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-xl text-indigo-700">
                {participant.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-semibold text-slate-900">{participant}</p>
                <p className="text-sm text-slate-500">{participant === hostName ? "Anfitrión" : "Participante"}</p>
              </div>
            </div>
            <div className={`rounded-full px-4 py-2 text-sm font-semibold ${
              revealed ? "bg-slate-100 text-slate-600" : hasVoted ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-500"
            }`}>
              {revealed ? voteValue ?? "—" : hasVoted ? "Votó" : "Pendiente"}
            </div>
          </div>
        );
      })}
    </div>
  );
}