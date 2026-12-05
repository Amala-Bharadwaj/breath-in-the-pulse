import { useRef } from 'react';
import { fin, type Data, type Win } from './data';
import { useMonitor, useWidth } from './monitor';
import { tipProps } from './tip';

const scale = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
const line = (xs: number[], ys: number[]) => xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join('');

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

function Tiles({ ws }: { ws: Win[] }) {
  const kept = ws.filter(d => d.answered);
  const mae = (a: Win[], f: (d: Win) => number) => (a.length ? (a.reduce((s, d) => s + Math.abs(f(d) - d.ref), 0) / a.length).toFixed(1) : '-');
  const keptMon = kept.filter(d => fin(d.monitor));
  const med = [...ws.map(d => d.ref)].sort((a, b) => a - b)[Math.floor(ws.length / 2)].toFixed(0);
  const tiles: [string, string, string, string, boolean][] = [
    ['True breathing rate', med, 'bpm', 'median, human-annotated', false],
    ['Breath in the Pulse error when it answers', mae(kept, d => d.tidal), 'bpm', 'mean absolute error', true],
    ['Answered', `${Math.round((100 * kept.length) / ws.length)}%`, '', `${kept.length} of ${ws.length} windows`, false],
    ['Chest monitor error, same windows', mae(keptMon, d => d.monitor as number), 'bpm', 'chest impedance, for comparison', false],
  ];
  return (
    <div className="sheet grid grid-cols-2 overflow-hidden lg:grid-cols-4">
      {tiles.map(([k, v, u, s, ours], j) => (
        <div key={k} className={`px-4 py-4 sm:px-5 ${j % 2 ? 'border-l' : ''} ${j >= 2 ? 'border-t lg:border-t-0' : ''} ${j === 2 ? 'lg:border-l' : ''} border-[rgba(28,22,17,.1)]`}>
          <div className="text-[13px] text-ink-2">{k}</div>
          <div className={`mt-1 font-display text-[40px] font-extrabold leading-none num ${ours ? 'text-est' : 'text-ink'}`}>{v}<small className="ml-1 font-sans text-[13px] font-medium text-ink-2">{u}</small></div>
          <div className="mt-1 text-[12.5px] text-[#7d7168]">{s}</div>
        </div>
      ))}
    </div>
  );
}

function Timeline({ ws }: { ws: Win[] }) {
  const { i, inspect } = useMonitor();
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box, 900), narrow = W < 600;
  const m = { l: 40, r: W - 16, t: 26, b: 270 };
  const vals = ws.flatMap(d => [d.ref, d.tidal, d.monitor]).filter(fin);
  const lo = Math.max(0, Math.floor(Math.min(...vals) / 5) * 5 - 5), hi = Math.ceil(Math.max(...vals) / 5) * 5 + 5;
  const x = scale(0, 480, m.l, m.r), y = scale(lo, hi, m.b, m.t);
  const yt: number[] = []; for (let v = lo; v <= hi; v += 5) yt.push(v);
  const mid = (d: Win) => d.start + 16;
  const mon = ws.filter(d => fin(d.monitor));
  const pick = (k: number) => { inspect(k); document.getElementById('replay')?.scrollIntoView({ block: 'start' }); };
  return (
    <div ref={box}>
      <svg className="chart" viewBox={`0 0 ${W} 300`} role="img" aria-label="Breathing rate over time">
        <defs>
          <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.5" height="6" fill="rgba(224,150,40,.28)" /></pattern>
        </defs>
        <text x={m.l - 8} y={12} textAnchor="end">bpm</text>
        {ws.map((d, k) => !d.answered && <rect key={k} x={x(d.start + 8)} y={m.t} width={x(d.start + 24) - x(d.start + 8)} height={m.b - m.t} fill="url(#hatch)" />)}
        <rect x={x(ws[Math.min(i, ws.length - 1)].start + 8)} y={m.t - 8} width={x(16) - x(0)} height={m.b - m.t + 8} rx={3} fill="#1257d4" opacity={0.12} />
        <Axes x={x} y={y} yt={yt} xt={narrow ? [0, 120, 240, 360, 480] : [0, 60, 120, 180, 240, 300, 360, 420, 480]} fmt={t => `${t / 60} min`} m={m} />
        <path d={line(mon.map(d => x(mid(d))), mon.map(d => y(d.monitor as number)))} fill="none" stroke="#cc4b17" strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" />
        <path d={line(ws.map(d => x(mid(d))), ws.map(d => y(d.ref)))} fill="none" stroke="#1c1611" strokeWidth={2} strokeLinejoin="round" />
        {ws.map((d, k) => (
          <g key={k}>
            <circle cx={x(mid(d))} cy={y(d.tidal)} r={5} fill={d.answered ? '#1257d4' : '#fffaf2'} stroke={d.answered ? '#fffaf2' : '#7d7168'} strokeWidth={d.answered ? 2 : 1.5} />
            <circle cx={x(mid(d))} cy={y(d.tidal)} r={12} fill="transparent" className="cursor-pointer" onClick={() => pick(k)}
              {...tipProps(() => `${(d.start / 60).toFixed(1)} to ${((d.start + 32) / 60).toFixed(1)} min<br>Reference ${d.ref.toFixed(1)} bpm<br>` +
                (!d.answered ? `Breath in the Pulse: <b>abstained</b> (expected error ${d.predicted_error.toFixed(1)} bpm)<br>It would have said ${d.tidal.toFixed(1)} bpm` : `Breath in the Pulse <b>${d.tidal.toFixed(1)}</b> bpm (error ${(d.tidal - d.ref).toFixed(1)})<br>Expected error ${d.predicted_error.toFixed(1)} bpm`) +
                `<br>Monitor ${fin(d.monitor) ? d.monitor.toFixed(1) + ' bpm' : 'not available'}`)} />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function Legend({ items }: { items: [React.ReactNode, string][] }) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-2">
      {items.map(([k, t]) => <span key={t} className="inline-flex items-center gap-2">{k}{t}</span>)}
    </div>
  );
}

export default function Patient({ data }: { data: Data }) {
  const { rid } = useMonitor();
  const ws = data.records[rid].windows;
  return (
    <section aria-labelledby="patient-h" className="px-5 pt-24 sm:px-8">
      <div className="mx-auto max-w-[1180px]">
        <p className="kicker m-0 text-[#b2402e]">Patient {rid}</p>
        <h2 id="patient-h" className="m-0 mt-3 font-display text-[clamp(40px,5.6vw,80px)] font-black uppercase leading-[.88] text-ink">One held-out patient, eight minutes</h2>
        <p className="mt-5 max-w-[75ch] text-[16px] text-ink-2">Every 16 second estimate for the patient on the monitor, next to the human-annotated truth and the bedside chest monitor. Click a point to show it on the monitor, with the reason it answered or stayed quiet.</p>
        <div className="mt-8"><Tiles ws={ws} /></div>
        <div className="sheet mt-4 p-4 sm:p-6">
          <p className="m-0 text-[15.5px] font-bold">Breathing rate across the 8 minute recording</p>
          <p className="m-0 mb-3 mt-1 text-[13.5px] text-ink-2">One estimate every 16 s from a 32 s window. Hatched windows are where Breath in the Pulse predicted its own error was too high and declined to answer.</p>
          <Timeline ws={ws} />
          <Legend items={[
            [<span className="h-0.5 w-4 bg-ink" />, 'Reference (human breath annotation)'],
            [<span className="h-2.5 w-2.5 rounded-full bg-est" />, 'Breath in the Pulse (from PPG)'],
            [<span className="w-4 border-t-2 border-dashed border-mon" />, 'Bedside monitor (chest impedance)'],
            [<span className="h-3 w-4 rounded-sm border border-[rgba(28,22,17,.3)] bg-[repeating-linear-gradient(135deg,rgba(224,150,40,.4)_0_2px,transparent_2px_5px)]" />, 'Abstained'],
          ]} />
        </div>
      </div>
    </section>
  );
}
