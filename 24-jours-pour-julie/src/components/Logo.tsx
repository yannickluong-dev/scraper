"use client";

import { useId } from "react";

/**
 * Logo « 24 jours pour Julie » : un médaillon doré, « 24 » au centre,
 * entouré de 24 perles — une par jour. `progress` colore les perles des jours découverts.
 */
export default function Logo({ size = 72, progress = 24, className = "", title = "24 jours pour Julie" }: { size?: number; progress?: number; className?: string; title?: string }) {
  const id = useId().replace(/:/g, "");
  const gold = `gold-${id}`;
  const dots = Array.from({ length: 24 }, (_, i) => {
    const a = ((i * 15 - 90) * Math.PI) / 180;
    return { x: 60 + 45 * Math.cos(a), y: 60 + 45 * Math.sin(a), on: i < progress };
  });
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={title} className={className}>
      <defs>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8a6a3e" />
          <stop offset="0.45" stopColor="#d9bf8f" />
          <stop offset="0.6" stopColor="#c9a774" />
          <stop offset="1" stopColor="#8a6a3e" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="57" fill="#fffaf2" stroke={`url(#${gold})`} strokeWidth="1.6" />
      <circle cx="60" cy="60" r="52" fill="none" stroke={`url(#${gold})`} strokeWidth="0.6" />
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={i % 6 === 0 ? 2.3 : 1.7} fill={d.on ? `url(#${gold})` : "rgba(179,151,108,0.28)"} />
      ))}
      {/* étoile */}
      <path d="M60 25.5l1.5 3.3 3.3 1.5-3.3 1.5-1.5 3.3-1.5-3.3-3.3-1.5 3.3-1.5z" fill={`url(#${gold})`} />
      <text
        x="60"
        y="72"
        textAnchor="middle"
        fontFamily="var(--font-playfair), 'Playfair Display', Georgia, serif"
        fontStyle="italic"
        fontWeight="600"
        fontSize="38"
        fill={`url(#${gold})`}
      >
        24
      </text>
      {/* cœur */}
      <path
        d="M60 92.5c-.4-.4-6-4.6-6-8.2 0-2 1.5-3.4 3.3-3.4 1.2 0 2.2.6 2.7 1.6.5-1 1.5-1.6 2.7-1.6 1.8 0 3.3 1.4 3.3 3.4 0 3.6-5.6 7.8-6 8.2z"
        fill="#9a4b3f"
        opacity="0.85"
      />
    </svg>
  );
}
