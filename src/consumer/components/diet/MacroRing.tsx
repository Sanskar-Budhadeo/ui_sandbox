interface Props {
  value: number;
  goal: number;
  size?: number;
  stroke?: number;
}
export const MacroRing = ({ value, goal, size = 120, stroke = 10 }: Props) => {
  const pct = Math.min(100, Math.round((value / Math.max(goal, 1)) * 100));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  const color =
    pct >= 90 ? "hsl(var(--scoring-excellent))" : pct >= 60 ? "hsl(var(--scoring-good))" : "hsl(var(--scoring-average))";
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} stroke="hsl(var(--muted))" strokeWidth={stroke} fill="none" opacity={0.3} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={c}
        strokeDashoffset={offset}
        className="transition-all duration-700"
      />
      <text
        x="50%"
        y="50%"
        dy=".35em"
        textAnchor="middle"
        className="rotate-90 origin-center fill-foreground font-bold text-xl"
        transform={`rotate(90 ${size / 2} ${size / 2})`}
      >
        {pct}%
      </text>
    </svg>
  );
};
