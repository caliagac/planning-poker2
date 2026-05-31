interface CardsProps {
  onSelect: (value: number | string) => void;
  disabled: boolean;
  selectedValue: number | string | null;
}

export default function Cards({ onSelect, disabled, selectedValue }: CardsProps) {
  const cards = [0, 1, 2, 3, 5, 8, 13, 21, "?", "☕"] as const;

  return (
    <div className="rounded-4xl border border-slate-200 bg-slate-50 p-5 shadow-sm">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((card) => {
          const isSelected = selectedValue !== null && selectedValue === card;
          return (
            <button
              key={card}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(card)}
              className={`flex h-32 flex-col items-center justify-center rounded-[28px] border text-3xl font-bold transition duration-300 ${
                isSelected
                  ? "border-indigo-600 bg-indigo-600 text-white shadow-[0_20px_40px_rgba(59,130,246,0.25)]"
                  : "border-slate-200 bg-white text-slate-900 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:border-slate-200 disabled:bg-slate-200 disabled:text-slate-500"
              } ${disabled ? "cursor-not-allowed opacity-70" : "hover:-translate-y-1"}`}
            >
              {card}
            </button>
          );
        })}
      </div>
    </div>
  );
}