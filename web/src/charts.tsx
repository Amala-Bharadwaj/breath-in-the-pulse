import type { ReactNode } from 'react';

export function Axes({ x, y, yt, xt, fmt, m }: { x: (v: number) => number; y: (v: number) => number; yt: number[]; xt: number[]; fmt: (v: number) => string; m: { l: number; r: number; b: number } }) {
  return (
    <g>
      {yt.map(t => (
        <g key={t}>
          <line x1={m.l} x2={m.r} y1={y(t)} y2={y(t)} stroke="rgba(214,84,76,.18)" />
          <text x={m.l - 8} y={y(t) + 4} textAnchor="end">{t}</text>
        </g>
      ))}
      {xt.map(t => <text key={t} x={x(t)} y={m.b + 18} textAnchor="middle">{fmt(t)}</text>)}
      <line x1={m.l} x2={m.r} y1={m.b} y2={m.b} stroke="rgba(28,22,17,.35)" />
    </g>
  );
}

export function Legend({ items }: { items: [ReactNode, string][] }) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-2">
      {items.map(([k, t]) => <span key={t} className="inline-flex items-center gap-2">{k}{t}</span>)}
    </div>
  );
}
