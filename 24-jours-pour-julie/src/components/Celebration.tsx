"use client";

import { useEffect, useRef } from "react";

type P = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; size: number; color: string; heart: boolean; life: number };

const COLORS = ["#d4b483", "#b3976c", "#e8d5b5", "#c98a7d", "#fffaf2", "#a5784f"];

/** Pluie de confettis et de cœurs dorés pour les grands moments. */
export default function Celebration({ active, duration = 5000 }: { active: boolean; duration?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const parts: P[] = [];
    const burst = (n: number) => {
      for (let i = 0; i < n; i++) {
        parts.push({
          x: w / 2 + (Math.random() - 0.5) * w * 0.6,
          y: h * 0.35 + (Math.random() - 0.5) * 80,
          vx: (Math.random() - 0.5) * 9,
          vy: -6 - Math.random() * 8,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.2,
          size: 6 + Math.random() * 8,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          heart: Math.random() < 0.35,
          life: 1,
        });
      }
    };
    const heart = (s: number) => {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.3);
      ctx.bezierCurveTo(0, 0, -s * 0.5, 0, -s * 0.5, s * 0.3);
      ctx.bezierCurveTo(-s * 0.5, s * 0.6, 0, s * 0.8, 0, s);
      ctx.bezierCurveTo(0, s * 0.8, s * 0.5, s * 0.6, s * 0.5, s * 0.3);
      ctx.bezierCurveTo(s * 0.5, 0, 0, 0, 0, s * 0.3);
      ctx.fill();
    };

    burst(140);
    const start = performance.now();
    let last = start;
    let raf = 0;
    const tick = (t: number) => {
      const dt = Math.min(2, (t - last) / 16.7);
      last = t;
      if (t - start < duration * 0.6 && Math.random() < 0.15) burst(6);
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.vy += 0.25 * dt;
        p.vx *= 0.99;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (t - start > duration * 0.7) p.life -= 0.02 * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.heart) heart(p.size * 1.3);
        else ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }
      if (t - start < duration) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, duration]);

  if (!active) return null;
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[60]" />;
}
