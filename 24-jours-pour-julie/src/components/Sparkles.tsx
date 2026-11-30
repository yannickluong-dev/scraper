/** Petits scintillements décoratifs (CSS pur). */
const SPOTS = [
  { top: "8%", left: "12%", delay: "0s", scale: 1 },
  { top: "18%", left: "82%", delay: "0.8s", scale: 0.7 },
  { top: "62%", left: "6%", delay: "1.6s", scale: 0.8 },
  { top: "78%", left: "88%", delay: "0.4s", scale: 1.1 },
  { top: "40%", left: "94%", delay: "2s", scale: 0.6 },
  { top: "90%", left: "30%", delay: "1.2s", scale: 0.7 },
];

export default function Sparkles({ count = 6 }: { count?: number }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {SPOTS.slice(0, count).map((s, i) => (
        <span
          key={i}
          className="sparkle"
          style={{ top: s.top, left: s.left, animationDelay: s.delay, transform: `scale(${s.scale})` }}
        />
      ))}
    </span>
  );
}
