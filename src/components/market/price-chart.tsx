"use client";

import { useState } from "react";
import { formatPrice } from "@/lib/market/config";
import type { PricePoint } from "@/lib/market/types";

/** Average sale price over time, one line, with a crosshair tooltip. */
export function PriceChart({ points, today, label, demo = false }: { points: PricePoint[]; today: Date; label: string; demo?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 560;
  const H = 180;
  const pad = { l: 48, r: 12, t: 10, b: 24 };
  const ys = points.map((p) => p.avg);
  const min = Math.min(...ys) * 0.95;
  const max = Math.max(...ys) * 1.05;
  const x = (i: number) => pad.l + (i / (points.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min || 1)) * (H - pad.t - pad.b);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.avg).toFixed(1)}`).join("");
  const ticks = [min, (min + max) / 2, max];
  const date = (daysAgo: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - daysAgo);
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  };
  const h = hover != null ? points[hover] : null;

  return (
    <figure>
      <figcaption className="mb-1 flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-xs text-black/50 dark:text-white/50">Last {points[0].daysAgo} days{demo && " · demo data"}</span>
      </figcaption>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full text-black/60 dark:text-white/60"
          role="img"
          aria-label={`${label}: from ${formatPrice(points[0].avg)} to ${formatPrice(points[points.length - 1].avg)}`}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - r.left) / r.width) * W;
            const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (points.length - 1));
            setHover(Math.max(0, Math.min(points.length - 1, i)));
          }}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="currentColor" strokeOpacity={0.12} />
              <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="currentColor">
                {formatPrice(t)}
              </text>
            </g>
          ))}
          {[0, Math.floor((points.length - 1) / 2), points.length - 1].map((i) => (
            <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} fontSize={11} fill="currentColor">
              {date(points[i].daysAgo)}
            </text>
          ))}
          <path d={path} fill="none" stroke="#2563eb" strokeWidth={2} strokeLinejoin="round" />
          {h && hover != null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="currentColor" strokeOpacity={0.35} />
              <circle cx={x(hover)} cy={y(h.avg)} r={4.5} fill="#2563eb" stroke="white" strokeWidth={2} />
            </g>
          )}
        </svg>
        {h && hover != null && (
          <div
            className="pointer-events-none absolute top-0 rounded border border-black/10 bg-white px-2 py-1 text-xs shadow dark:border-white/20 dark:bg-neutral-900"
            style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${hover > points.length / 2 ? "-105%" : "5%"})` }}
          >
            <div className="text-black/60 dark:text-white/60">{date(h.daysAgo)}</div>
            <div className="font-medium tabular-nums">{formatPrice(h.avg)}</div>
            <div className="text-black/60 dark:text-white/60">{h.sales} sold</div>
          </div>
        )}
      </div>
    </figure>
  );
}
