interface ControlsProps {
  onReveal: () => void;
  onReset: () => void;
  isHost: boolean;
  revealed: boolean;
}

export default function Controls({ onReveal, onReset, isHost, revealed }: ControlsProps) {
  if (!isHost) {
    return null;
  }

  return (
    <div className="flex gap-4">
      <button
        onClick={onReveal}
        disabled={revealed}
        className="flex-1 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 text-white font-bold py-3 px-6 rounded-lg transition"
      >
        {revealed ? "✓ Reveladas" : "📋 Revelar"}
      </button>
      <button
        onClick={onReset}
        className="flex-1 bg-orange-600 hover:bg-orange-700 text-white font-bold py-3 px-6 rounded-lg transition"
      >
        🔄 Reiniciar
      </button>
    </div>
  );
}