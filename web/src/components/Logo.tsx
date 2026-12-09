/**
 * The Lifeboat lifebuoy. `lit` is how many of its four orange segments are lit (default all four),
 * so the same mark doubles as a progress meter on the boarding pass and the departures board.
 */
const C = 2 * Math.PI * 14;
const SEG = C / 8;

export function LogoMark({ size = 34, lit = 4, label }: { size?: number; lit?: number; label?: string }) {
  const n = Math.max(0, Math.min(4, lit));
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <circle cx="20" cy="20" r="14" fill="none" stroke="var(--ink)" strokeWidth="10.5" />
      <circle cx="20" cy="20" r="14" fill="none" stroke="var(--white)" strokeWidth="7.5" />
      <circle cx="20" cy="20" r="14" fill="none" stroke="var(--rule-soft)" strokeWidth="7.5" strokeDasharray={`${SEG} ${SEG}`} transform="rotate(-22.5 20 20)" />
      {n > 0 && (
        <circle
          cx="20"
          cy="20"
          r="14"
          fill="none"
          stroke="var(--rescue)"
          strokeWidth="7.5"
          strokeDasharray={Array.from({ length: n }, () => `${SEG} ${SEG}`).join(" ") + ` 0 ${C}`}
          transform="rotate(-112.5 20 20)"
        />
      )}
    </svg>
  );
}
