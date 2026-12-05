import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { gsap } from 'gsap';
import DecryptedText from '../rb/DecryptedText';
import CountUp from '../rb/CountUp';
import SpotlightCard from '../rb/SpotlightCard';
import Sweep from '../Sweep';
import { OURS, STATE_COLOR, pct, reduced, stateOf, type Data, type Rec } from '../data';

export const REPO = 'https://github.com/Amala-Bharadwaj/tidal';
const SAME = { guess: 1.93, monitor: 1.04 };

const line = (xs: number[], ys: number[]) => xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join('');

function useDraw(deps: unknown[], step = 0.5) {
  const ref = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    if (reduced || !ref.current) return;
    const paths = gsap.utils.toArray<SVGPathElement>('.draw', ref.current);
    const ctx = gsap.context(() => {
      paths.forEach((p, k) => {
        const len = p.getTotalLength();
        gsap.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.6, delay: 0.3 + k * step, ease: 'power2.inOut' });
      });
    });
    return () => ctx.revert();
  }, deps);
  return ref;
}

function Kicker({ children, tone = 'text-fine' }: { children: ReactNode; tone?: string }) {
  return <p className={`kicker m-0 !text-[22px] ${tone}`}>{children}</p>;
}

function Title({ children, dark = true }: { children: ReactNode; dark?: boolean }) {
  return <h2 className={`m-0 mt-5 font-display text-[96px] font-black uppercase leading-[.86] ${dark ? 'text-white' : 'text-ink'}`}>{children}</h2>;
}

export interface Slide { dark: boolean; color: string; label: string; render: (d: Data) => ReactNode }

function Cover({ rec }: { rec: Rec }) {
  return (
    <div className="flex h-full flex-col px-[140px] pt-[110px]" data-state="ok">
      <p className="kicker m-0 !text-[22px] text-[#9fb3c1]">Respiratory rate from a fingertip pulse oximeter</p>
      <h1 className="m-0 mt-8 font-display text-[250px] font-black uppercase leading-[.82] text-white">
        <DecryptedText text="Breath in" animateOn="view" sequential speed={35} characters="0123456789-=+~^" parentClassName="block" encryptedClassName="text-fine" />
        <DecryptedText text="the Pulse" animateOn="view" sequential speed={35} characters="0123456789-=+~^" parentClassName="block" className="glow-text" encryptedClassName="text-fine" />
      </h1>
      <p className="m-0 mt-10 max-w-[1150px] text-[36px] leading-snug text-[#c9d6df]">Breaths per minute from the oximeter waveform alone, with a second model that predicts when not to trust the number.</p>
      <div className="relative mt-auto h-[230px] -mx-[140px]">
        <Sweep rec={rec} color={STATE_COLOR.ok} label="Pulse oximeter waveform drawn live" className="block h-full w-full" lineWidth={3} glow={22} ticks={false} />
      </div>
      <p className="m-0 pb-20 text-[22px] text-[#9fb3c1]">Research prototype on a public ICU dataset. Not a medical device.</p>
    </div>
  );
}

function Problem({ rec }: { rec: Rec }) {
  const ref = useDraw([rec]);
  const d = useMemo(() => {
    const n = rec.ppg_hz * 20, v = rec.ppg.slice(0, n), lo = Math.min(...v), hi = Math.max(...v);
    return line(v.map((_, k) => (k / (n - 1)) * 1920), v.map(y => 20 + (1 - (y - lo) / (hi - lo)) * 200));
  }, [rec]);
  return (
    <div className="flex h-full flex-col pt-[120px]">
      <div className="px-[140px]">
        <Kicker tone="text-[#b2402e]">The problem on wards</Kicker>
        <p className="m-0 mt-8 max-w-[1550px] font-serif text-[84px] leading-[1.08] text-ink">Breathing rate is the earliest and most sensitive sign of deterioration, and the vital sign most often counted badly or not at all on general wards, usually by eye a few times a day.</p>
        <p className="m-0 mt-10 text-[36px] text-ink-2">Most of those patients already wear a pulse oximeter.</p>
      </div>
      <svg ref={ref} viewBox="0 0 1920 240" className="mt-auto mb-[90px] block w-full" aria-hidden="true">
        <path className="draw" d={d} fill="none" stroke="#c4321f" strokeWidth="4" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function Marks({ rec }: { rec: Rec }) {
  const W = 1640, H = 500, m = { l: 230, r: W - 10, t: 6, b: H - 40 };
  const lanes = [
    { key: 'ppg', name: 'Pulse waveform', sub: 'what the clip records' },
    { key: 'riiv', name: 'Baseline', sub: 'RIIV, peak height' },
    { key: 'riav', name: 'Amplitude', sub: 'RIAV, peak minus trough' },
    { key: 'rifv', name: 'Timing', sub: 'RIFV, beat interval' },
  ] as const;
  const lane = (m.b - m.t) / lanes.length;
  const x = (t: number) => m.l + (t / 60) * (m.r - m.l);
  const ref = useDraw([rec], 0.55);
  return (
    <div className="h-full px-[140px] pt-[100px]">
      <Kicker tone="text-[#b2402e]">Where breathing hides</Kicker>
      <Title dark={false}>Three breathing marks in every pulse</Title>
      <p className="m-0 mt-6 max-w-[1500px] text-[30px] text-ink-2">Each breath shifts the baseline, changes the size of each pulse, and speeds up then slows down the heartbeat. First minute of a held-out patient; ticks are breaths a human counted.</p>
      <div className="sheet mt-8 p-6">
        <svg ref={ref} className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Pulse waveform and three breathing signals">
          {lanes.map((l, i) => {
            const top = m.t + lane * i + 8, bot = m.t + lane * (i + 1) - 8;
            let d: string;
            if (l.key === 'ppg') {
              const lo = Math.min(...rec.ppg), hi = Math.max(...rec.ppg);
              d = line(rec.ppg.map((_, k) => x(k / rec.ppg_hz)), rec.ppg.map(v => bot - ((v - lo) / (hi - lo)) * (bot - top)));
            } else {
              const v = rec.mods[l.key];
              d = line(v.map((_, j) => x(rec.mod_t0 + j / rec.mod_hz)), v.map(y => bot - ((Math.max(-3, Math.min(3, y)) + 3) / 6) * (bot - top)));
            }
            return (
              <g key={l.key}>
                {i > 0 && <line x1={0} x2={m.r} y1={m.t + lane * i} y2={m.t + lane * i} stroke="rgba(214,84,76,.3)" strokeDasharray="3 5" />}
                <text x={0} y={m.t + lane * (i + 0.5)} style={{ font: '800 32px var(--font-display)', fill: '#1c1611', textTransform: 'uppercase' }}>{l.name.toUpperCase()}</text>
                <text x={0} y={m.t + lane * (i + 0.5) + 30} style={{ font: '20px var(--font-sans)', fill: '#5a4e44' }}>{l.sub}</text>
                <path className="draw" d={d} fill="none" stroke={i === 0 ? '#c4321f' : '#1257d4'} strokeWidth={i === 0 ? 2 : 3} strokeLinejoin="round" />
              </g>
            );
          })}
          {rec.breaths.filter(b => b <= 60).map(b => <line key={b} x1={x(b)} x2={x(b)} y1={m.b + 4} y2={m.b + 22} stroke="#1c1611" strokeWidth={2.5} />)}
          <line x1={m.l} x2={m.r} y1={m.b + 4} y2={m.b + 4} stroke="rgba(28,22,17,.3)" />
        </svg>
      </div>
    </div>
  );
}

const STEPS = [
  ['Beats', 'Band-pass the waveform (0.5 to 8 Hz), find each pulse peak and the trough before it.'],
  ['Three marks', 'Per beat: baseline (RIIV), amplitude (RIAV) and timing (RIFV), resampled to 4 Hz.'],
  ['Rates', 'In each 32 s window, every 16 s, the dominant breathing rate of each mark and how clear it is.'],
  ['Fusion', 'A gradient-boosted model turns the three rates, their quality, heart rate and agreement into one rate.'],
  ['Abstention', 'A second model predicts the error of that rate. It answers only when predicted error is 2.82 bpm or less.'],
];

function How() {
  return (
    <div className="h-full px-[140px] pt-[110px]">
      <Kicker>How it works</Kicker>
      <Title>Five steps, one number or none</Title>
      <ol className="m-0 mt-20 grid list-none grid-cols-5 gap-6 p-0">
        {STEPS.map(([t, d], k) => (
          <li key={t} className={`relative rounded-md border p-7 ${k === 4 ? 'border-fine/70 bg-fine/10 shadow-[0_0_60px_-20px_#4cc4ff]' : 'border-white/15 bg-white/[.03]'}`}>
            <span className="font-display text-[88px] font-black leading-none text-fine/80 num">{k + 1}</span>
            <p className="m-0 mt-5 font-display text-[40px] font-extrabold uppercase leading-none text-white">{t}</p>
            <p className="m-0 mt-4 text-[24px] leading-snug text-[#c9d6df]">{d}</p>
          </li>
        ))}
      </ol>
      <p className="m-0 mt-14 text-[26px] text-[#9fb3c1]">The error model is trained on out-of-fold errors, grouped by patient, so it learns from honest mistakes. The threshold was set on training patients to answer 80% of windows.</p>
    </div>
  );
}

function Quiet({ data }: { data: Data }) {
  const all = Object.values(data.records).flatMap(r => r.windows);
  const count = (s: string) => all.filter(w => stateOf(w) === s).length;
  const lim = data.metrics.config.abstain_threshold_bpm.toFixed(2);
  const cards = [
    { s: 'ok', title: 'Answered', body: `Predicted error within ${lim} bpm and the reading is in the normal 12 to 20 range. The number glows blue.` },
    { s: 'outside', title: 'Outside 12 to 20', body: 'It answered and the reading is outside the normal range, so the number flashes red. It marks the reading; it is not an alarm.' },
    { s: 'declined', title: 'Count by hand', body: `Predicted error over ${lim} bpm. No number is shown; the count goes back to the nurse.` },
  ] as const;
  return (
    <div className="h-full px-[140px] pt-[110px]">
      <Kicker tone="text-unsure">Staying quiet</Kicker>
      <Title>It says count by hand when it expects to be wrong</Title>
      <div className="mt-16 grid grid-cols-3 gap-8">
        {cards.map(c => (
          <SpotlightCard key={c.s} spotlightColor={STATE_COLOR[c.s]} theme="dark" className="!rounded-md !p-10" data-state={c.s}>
            <div className="flex items-center gap-4"><span className={`lamp !h-5 !w-5 ${c.s === 'outside' ? 'alarm' : ''}`} /><span className="kicker !text-[24px] text-white">{c.title}</span></div>
            <p className="m-0 mt-8 font-display text-[170px] font-extrabold leading-[.85] num glow-text"><CountUp to={count(c.s)} duration={1.2} /></p>
            <p className="m-0 mt-2 text-[24px] text-[#9fb3c1]">of {all.length} held-out windows</p>
            <p className="m-0 mt-6 text-[26px] leading-snug text-[#c9d6df]">{c.body}</p>
          </SpotlightCard>
        ))}
      </div>
    </div>
  );
}

function Results({ data }: { data: Data }) {
  const ours = data.metrics.results[OURS];
  const total = data.metrics.config.n_test_windows;
  const cards = [
    { label: 'Breath in the Pulse', value: ours.mae_bpm, tone: 'text-fine', note: 'Finger clip only' },
    { label: 'Guessing the typical rate', value: SAME.guess, tone: 'text-[#d7c7b5]', note: 'Training median, every time' },
    { label: 'Wired chest monitor', value: SAME.monitor, tone: 'text-[#ff9a6b]', note: 'A different sensor, still more accurate' },
  ];
  return (
    <div className="h-full px-[140px] pt-[110px]" data-state="ok">
      <Kicker>Results on {data.metrics.config.test_subjects.length} held-out patients</Kicker>
      <Title>Mean error on the same {ours.n_windows} answered windows</Title>
      <div className="mt-16 grid grid-cols-3 gap-8">
        {cards.map(c => (
          <div key={c.label} className="rounded-md border border-white/15 bg-[repeating-linear-gradient(135deg,rgba(255,255,255,.03)_0_1px,transparent_1px_10px)] p-10">
            <p className="m-0 text-[28px] font-semibold text-[#dbe5ec]">{c.label}</p>
            <p className={`m-0 mt-6 font-display text-[180px] font-extrabold leading-[.85] num ${c.tone}`}><CountUp to={c.value} decimals={2} duration={1.4} /></p>
            <p className="m-0 mt-3 text-[26px] text-[#9fb3c1]">breaths per minute. {c.note}.</p>
          </div>
        ))}
      </div>
      <p className="m-0 mt-14 text-[34px] text-white">It answers <b className="text-fine">{pct(ours.coverage)}</b> of windows ({ours.n_windows} of {total}) and says count by hand on the rest. Every method above is scored on exactly those windows.</p>
    </div>
  );
}

function Fails({ data }: { data: Data }) {
  const ours = data.metrics.results[OURS];
  const caught = Math.round((ours.tachypnoea_sensitivity ?? 0) * ours.n_tachypnoea_windows);
  return (
    <div className="grid h-full grid-cols-[1fr_1.15fr] gap-20 px-[140px] pt-[110px]">
      <div>
        <Kicker tone="text-[#b2402e]">Where it fails</Kicker>
        <Title dark={false}>Fast breathing</Title>
        <p className="m-0 mt-12 font-display text-[260px] font-black leading-[.8] text-[#c4321f] num">{caught} of {ours.n_tachypnoea_windows}</p>
        <p className="m-0 mt-8 text-[32px] leading-snug text-ink">fast-breathing windows (21 bpm and over) caught among those it answered. It mostly declines there, and when it answers it underestimates. It must not be used to raise or suppress alarms.</p>
      </div>
      <div className="sheet self-start p-10">
        <table className="data !text-[26px]">
          <thead><tr><th className="!text-[20px]">True rate</th><th className="!text-[20px]">Windows</th><th className="!text-[20px]">Answered</th><th className="!text-[20px] !whitespace-normal">Error when answering, bpm</th></tr></thead>
          <tbody>
            {Object.entries(data.metrics.by_rate_band).map(([name, s]) => {
              const edge = !name.startsWith('12');
              return (
                <tr key={name}>
                  <td className="!py-5">{name}</td>
                  <td>{s.n_windows}</td>
                  <td className={edge ? 'font-bold text-[#b2271a]' : ''}>{pct(s.abstaining.coverage)}</td>
                  <td className={edge ? 'font-bold text-[#b2271a]' : ''}>{s.abstaining.mae_bpm.toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="m-0 mt-6 text-[22px] text-ink-2">Almost all fast-breathing windows come from one patient and all slow-breathing windows from another, so these numbers are fragile.</p>
      </div>
    </div>
  );
}

const HARMS = [
  ['Who benefits', 'Ward patients who wear an oximeter but whose breathing is counted by eye a few times a day.'],
  ['Harmed by a low estimate', 'A patient breathing fast whose rate is reported as normal would be escalated late. This is the failure measured here.'],
  ['Harmed by a high estimate', 'False alarms add to alarm fatigue.'],
  ['Not covered by this data', 'Children, ambulatory or moving patients, low perfusion, arrhythmia, other oximeter hardware, and patients with darker skin: the dataset does not report skin pigmentation, which is known to affect pulse oximeter accuracy.'],
];

function Harms() {
  return (
    <div className="h-full px-[140px] pt-[110px]">
      <Kicker tone="text-[#b2402e]">Read before trusting it</Kicker>
      <Title dark={false}>Who could be harmed</Title>
      <dl className="sheet m-0 mt-14 grid grid-cols-2 overflow-hidden">
        {HARMS.map(([t, d], k) => (
          <div key={t} className={`p-10 ${k > 1 ? 'border-t border-[rgba(28,22,17,.12)]' : ''} ${k % 2 ? 'border-l border-[rgba(28,22,17,.12)]' : ''}`}>
            <dt className={`font-display text-[44px] font-extrabold uppercase leading-none ${k === 1 ? 'text-[#c4321f]' : 'text-ink'}`}>{t}</dt>
            <dd className="m-0 mt-4 text-[27px] leading-snug text-ink-2">{d}</dd>
          </div>
        ))}
      </dl>
      <p className="m-0 mt-8 text-[24px] text-ink-2">53 adult ICU patients from one hospital, 13 held out. Confidence intervals are wide.</p>
    </div>
  );
}

function Try() {
  return (
    <div className="flex h-full flex-col items-start justify-center px-[140px]" data-state="ok">
      <Kicker>Try it</Kicker>
      <h2 className="m-0 mt-6 font-display text-[200px] font-black uppercase leading-[.84] text-white">Open the <span className="glow-text">bedside replay</span></h2>
      <p className="m-0 mt-10 max-w-[1300px] text-[36px] leading-snug text-[#c9d6df]">Replay any of the held-out patients, see why it answered or stayed quiet, watch the whole ward on one clock, and add noise to the signal.</p>
      <a href="./" onClick={e => e.stopPropagation()} className="mt-14 inline-flex items-center gap-5 rounded-md px-12 py-7 font-display text-[44px] font-bold uppercase tracking-[.1em] text-night no-underline" style={{ background: STATE_COLOR.ok, boxShadow: `0 0 60px -6px ${STATE_COLOR.ok}` }}>Open the tool</a>
      <p className="m-0 mt-10 text-[24px] text-[#9fb3c1]">Code and full method: {REPO.replace('https://', '')}</p>
    </div>
  );
}

export const SLIDES: Slide[] = [
  { dark: true, color: STATE_COLOR.ok, label: 'Title', render: d => <Cover rec={d.records['12']} /> },
  { dark: false, color: STATE_COLOR.ok, label: 'The problem on wards', render: d => <Problem rec={d.records['12']} /> },
  { dark: false, color: STATE_COLOR.ok, label: 'Three breathing marks', render: d => <Marks rec={d.records['12']} /> },
  { dark: true, color: STATE_COLOR.ok, label: 'How it works', render: () => <How /> },
  { dark: true, color: STATE_COLOR.declined, label: 'Staying quiet', render: d => <Quiet data={d} /> },
  { dark: true, color: STATE_COLOR.ok, label: 'Results', render: d => <Results data={d} /> },
  { dark: false, color: STATE_COLOR.outside, label: 'Where it fails', render: d => <Fails data={d} /> },
  { dark: false, color: STATE_COLOR.outside, label: 'Who could be harmed', render: () => <Harms /> },
  { dark: true, color: STATE_COLOR.ok, label: 'Try it', render: () => <Try /> },
];
