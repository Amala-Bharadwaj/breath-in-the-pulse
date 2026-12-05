import { useMemo, useRef, useState } from 'react';
import ElasticSlider from './rb/ElasticSlider';
import { pct, type Data } from './data';
import { useMonitor, useWidth } from './monitor';
import { Axes, Legend } from './Patient';

function gauss(seed: number) {
  let a = seed >>> 0;
  const u = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return () => Math.sqrt(-2 * Math.log(u() || 1e-9)) * Math.cos(2 * Math.PI * u());
}

export default function Stress({ data }: { data: Data }) {
  const { rid } = useMonitor();
  const [level, setLevel] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box, 900);
  const st = data.stress, lv = st.levels[level], sum = st.summary[level], base = st.summary[0];
  const rec = data.records[rid], lim = data.metrics.config.abstain_threshold_bpm;
  const last = st.summary[st.summary.length - 1];
  const low = st.summary.reduce((a, d) => (d.answered < a.answered ? d : a));

  const noisy = useMemo(() => {
    const n = rec.ppg_hz * 10, ppg = rec.ppg.slice(0, n);
    const mean = rec.ppg.reduce((a, b) => a + b, 0) / rec.ppg.length;
    const sd = Math.sqrt(rec.ppg.reduce((a, b) => a + (b - mean) ** 2, 0) / rec.ppg.length);
    const g = gauss(Number(rid) * 101 + level);
    const v = ppg.map(p => p + lv * sd * g());
    const span = Math.max(...rec.ppg) - Math.min(...rec.ppg), lo = Math.min(...rec.ppg) - span, hi = Math.max(...rec.ppg) + span;
    return v.map((p, k) => `${k ? 'L' : 'M'}${(4 + (k / (n - 1)) * (W - 8)).toFixed(1)},${Math.max(2, Math.min(108, 6 + (1 - (p - lo) / (hi - lo)) * 98)).toFixed(1)}`).join('');
  }, [rec, rid, level, lv, W]);

  const rows = st.records[rid][level].map(([start, ref, tidal, pe]) => ({ start, ref, tidal, answered: pe <= lim }));
  const all = st.records[rid].flat().flatMap(d => [d[1], d[2]]);
  const m = { l: 40, r: W - 16, t: 26, b: 228 };
  const ylo = Math.max(0, Math.floor(Math.min(...all) / 5) * 5), yhi = Math.ceil(Math.max(...all) / 5) * 5;
  const x = (v: number) => m.l + (v / 480) * (m.r - m.l), y = (v: number) => m.b - ((v - ylo) / (yhi - ylo)) * (m.b - m.t);
  const yt: number[] = []; for (let v = ylo; v <= yhi; v += 5) yt.push(v);
  const stats: [string, string, string, boolean][] = [
    ['Answered', pct(sum.answered), `of ${sum.n_windows} windows, ${data.metrics.config.test_subjects.length} patients`, false],
    ['Error when it answers', sum.mae_answered_bpm == null ? '-' : sum.mae_answered_bpm.toFixed(2), 'mean absolute error, bpm', true],
    ['Error if it always answered', sum.mae_always_bpm.toFixed(2), 'mean absolute error, bpm', false],
  ];

  return (
    <section aria-labelledby="stress-h" className="px-5 pt-24 sm:px-8">
      <div className="mx-auto max-w-[1180px]">
        <p className="kicker m-0 text-[#b2402e]">Stress test</p>
        <h2 id="stress-h" className="m-0 mt-3 font-display text-[clamp(40px,5.6vw,80px)] font-black uppercase leading-[.88] text-ink">Add noise to the signal</h2>
        <p className="mt-5 max-w-[75ch] text-[16px] text-ink-2">A separate experiment, not part of the held-out results above. White noise is added to the raw oximeter signal of the {data.metrics.config.test_subjects.length} held-out patients and the same trained models are run again. Synthetic noise is not the same as a patient moving.</p>
        <div ref={box} className="sheet mt-8 p-4 sm:p-6">
          <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <div>
              <p className="m-0 text-[15.5px] font-bold" id="noise-label">Added noise</p>
              <div className="mt-2 text-est">
                <ElasticSlider defaultValue={0} startingValue={0} maxValue={st.levels.length - 1} isStepped stepSize={1} ticks onChange={v => setLevel(Math.round(v))}
                  valuePosition="none" thickness={8} activeThickness={14} trackColor="rgba(18,87,212,.15)" rangeColor="#1257d4" thumb thumbColor="#fffaf2"
                  ariaLabel="Added noise" className="!w-full" style={{ '--elastic-slider-hit': '44px' } as React.CSSProperties} formatValue={v => (st.levels[Math.round(v)] ? `${st.levels[Math.round(v)]} times the signal's standard deviation` : 'none')} />
              </div>
              <output className="mt-1 block text-[13.5px] text-ink-2" aria-live="polite">{lv ? `Noise ${lv} times the signal's own standard deviation.` : 'No noise added. These match the held-out results.'}</output>
            </div>
            <div className="grid grid-cols-3 overflow-hidden rounded-md border border-[rgba(28,22,17,.12)]">
              {stats.map(([k, v, s, ours], j) => (
                <div key={k} className={`px-3 py-3 sm:px-4 ${j ? 'border-l border-[rgba(28,22,17,.12)]' : ''}`}>
                  <div className="text-[12.5px] text-ink-2">{k}</div>
                  <div className={`mt-1 font-display text-[clamp(26px,3vw,36px)] font-extrabold leading-none num ${ours ? 'text-est' : 'text-ink'}`}>{v}</div>
                  <div className="mt-1 text-[12px] text-[#7d7168]">{s}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-6 rounded-md bg-[#060d14] p-3">
            <svg className="chart" viewBox={`0 0 ${W} 110`} role="img" aria-label="Oximeter waveform with added noise">
              <path d={noisy} fill="none" stroke="#4cc4ff" strokeWidth={1.2} strokeLinejoin="round" style={{ filter: 'drop-shadow(0 0 4px rgba(76,196,255,.6))' }} />
            </svg>
          </div>
          <p className="m-0 mt-2 text-[13.5px] text-ink-2">First 10 s of the patient on the monitor, with noise of the chosen strength drawn in your browser to show what the models receive.</p>
          <p className="m-0 mt-5 text-[15.5px] font-bold">Patient {rid}: {rows.filter(d => d.answered).length} of {rows.length} windows answered at this noise level</p>
          <svg className="chart mt-2" viewBox={`0 0 ${W} 260`} role="img" aria-label="Estimates with added noise">
            <text x={m.l - 8} y={10} textAnchor="end">bpm</text>
            <Axes x={x} y={y} yt={yt} xt={W < 600 ? [0, 120, 240, 360, 480] : [0, 60, 120, 180, 240, 300, 360, 420, 480]} fmt={t => `${t / 60} min`} m={m} />
            <path d={rows.map((d, i) => `${i ? 'L' : 'M'}${x(d.start + 16).toFixed(1)},${y(d.ref).toFixed(1)}`).join('')} fill="none" stroke="#1c1611" strokeWidth={2} strokeLinejoin="round" />
            {rows.map((d, k) => <circle key={k} cx={x(d.start + 16)} cy={y(d.tidal)} r={5} fill={d.answered ? '#1257d4' : '#fffaf2'} stroke={d.answered ? '#fffaf2' : '#7d7168'} strokeWidth={d.answered ? 2 : 1.5} style={{ transition: 'cy .45s cubic-bezier(.2,.8,.2,1)' }} />)}
          </svg>
          <Legend items={[
            [<span className="h-0.5 w-4 bg-ink" />, 'Reference (human breath annotation)'],
            [<span className="h-2.5 w-2.5 rounded-full bg-est" />, 'Answered'],
            [<span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-[#7d7168]" />, 'Declined (where it would have said)'],
          ]} />
          <p className="m-0 mt-4 border-t border-[rgba(28,22,17,.12)] pt-3 text-[14px] text-ink-2">
            With no noise it answers {pct(base.answered)} of windows with an error of {base.mae_answered_bpm?.toFixed(2)} bpm. Its answer rate falls to a low of {pct(low.answered)} at {low.noise} times the signal's spread, and at the strongest noise it answers {pct(last.answered)} with an error of {last.mae_answered_bpm?.toFixed(2)} bpm, against {last.mae_always_bpm.toFixed(2)} bpm if it always answered. The error model declines more often under noise, but only partly: the error on the windows it answers still grows.
          </p>
        </div>
      </div>
    </section>
  );
}
