import { useLayoutEffect, useMemo, useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import ScrollReveal from './rb/ScrollReveal';
import SpotlightCard from './rb/SpotlightCard';
import { stateOf, type Data, type Rec } from './data';
import { useMonitor, useWidth } from './monitor';

gsap.registerPlugin(ScrollTrigger);

const line = (xs: number[], ys: number[]) => xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join('');

function Problem({ rec }: { rec: Rec }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const pathLength = useTransform(scrollYProgress, [0.05, 0.75], [0, 1]);
  const d = useMemo(() => {
    const n = rec.ppg_hz * 24, v = rec.ppg.slice(0, n), lo = Math.min(...v), hi = Math.max(...v);
    return line(v.map((_, k) => (k / (n - 1)) * 1600), v.map(y => 40 + (1 - (y - lo) / (hi - lo)) * 220));
  }, [rec]);
  return (
    <section ref={ref} aria-labelledby="problem-h" className="relative overflow-hidden px-5 pb-10 pt-24 sm:px-8 sm:pt-32">
      <div className="mx-auto max-w-[1100px]">
        <p className="kicker m-0 text-[#b2402e]" id="problem-h">The problem</p>
        <ScrollReveal baseOpacity={0.12} enableBlur blurStrength={4} baseRotation={0} containerClassName="!mt-4" textClassName="!font-serif !font-normal !text-[clamp(30px,4.4vw,60px)] !leading-[1.12] text-ink">
          Breathing rate is one of the earliest signs that a ward patient is getting worse, and the vital sign most often counted badly or not at all. Most of those patients already wear a pulse oximeter on one finger.
        </ScrollReveal>
      </div>
      <svg viewBox="0 0 1600 300" preserveAspectRatio="none" className="mt-6 block h-[160px] w-[140%] max-w-none -translate-x-[8%] sm:h-[240px]" aria-hidden="true">
        <path d={d} fill="none" stroke="rgba(28,22,17,.12)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <motion.path d={d} fill="none" stroke="#c4321f" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" style={{ pathLength }} />
      </svg>
      <p className="mx-auto mt-2 max-w-[1100px] text-[14px] text-ink-2">The finger clip records this waveform, one pulse per heartbeat. Breathing is in there too, if you know where to look.</p>
    </section>
  );
}

function Signals({ rec }: { rec: Rec }) {
  const wrap = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box, 900);
  const H = W < 600 ? 360 : 420;
  const m = { l: W < 600 ? 84 : 118, r: W - 8, t: 8, b: H - 30 };
  const lanes = [
    { key: 'ppg', name: 'Pulse waveform', sub: 'what the clip sees' },
    { key: 'riiv', name: 'Baseline', sub: 'RIIV' },
    { key: 'riav', name: 'Amplitude', sub: 'RIAV' },
    { key: 'rifv', name: 'Timing', sub: 'RIFV' },
  ] as const;
  const lane = (m.b - m.t) / lanes.length;
  const x = (t: number) => m.l + (t / 60) * (m.r - m.l);
  const paths = lanes.map(({ key }, i) => {
    const top = m.t + lane * i + 6, bot = m.t + lane * (i + 1) - 6;
    if (key === 'ppg') {
      const lo = Math.min(...rec.ppg), hi = Math.max(...rec.ppg);
      return line(rec.ppg.map((_, k) => x(k / rec.ppg_hz)), rec.ppg.map(v => bot - ((v - lo) / (hi - lo)) * (bot - top)));
    }
    const v = rec.mods[key];
    return line(v.map((_, j) => x(rec.mod_t0 + j / rec.mod_hz)), v.map(y => bot - ((Math.max(-3, Math.min(3, y)) + 3) / 6) * (bot - top)));
  });

  useLayoutEffect(() => {
    const el = wrap.current!;
    const mm = gsap.matchMedia();
    mm.add({ wide: '(min-width: 900px)', motion: '(prefers-reduced-motion: no-preference)' }, ctx => {
      const { wide, motion: moving } = ctx.conditions as { wide: boolean; motion: boolean };
      const strokes = gsap.utils.toArray<SVGPathElement>('.draw', el);
      const labels = gsap.utils.toArray<HTMLElement>('.lane-label', el);
      if (!moving) return;
      strokes.forEach(p => { const len = p.getTotalLength(); gsap.set(p, { strokeDasharray: len, strokeDashoffset: len }); });
      const tl = gsap.timeline({
        scrollTrigger: wide
          ? { trigger: el, start: 'top top', end: '+=1400', pin: true, scrub: 0.6 }
          : { trigger: el, start: 'top 70%', end: 'bottom 60%', scrub: 0.6 },
      });
      strokes.forEach((p, k) => {
        tl.to(p, { strokeDashoffset: 0, ease: 'none', duration: 1 }, k * 0.8);
        tl.from(labels[k], { autoAlpha: 0.15, duration: 0.4 }, k * 0.8);
      });
      return () => strokes.forEach(p => gsap.set(p, { clearProps: 'strokeDasharray,strokeDashoffset' }));
    });
    return () => mm.revert();
  }, [rec, W]);

  return (
    <section aria-labelledby="signals-h" className="px-5 sm:px-8">
      <div ref={wrap} className="mx-auto flex min-h-[100svh] max-w-[1180px] flex-col justify-center py-16">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
          <div>
            <p className="kicker m-0 text-[#b2402e]">How it reads breathing</p>
            <h2 id="signals-h" className="m-0 mt-3 font-display text-[clamp(40px,5.6vw,80px)] font-black uppercase leading-[.88] text-ink">Three breathing signals hidden in one pulse</h2>
          </div>
          <p className="m-0 text-[16px] text-ink-2">Each breath shifts the waveform's baseline, changes the size of each pulse, and speeds up then slows down the heartbeat. Breath in the Pulse measures the rate of all three in every 32 second window, combines them, and predicts its own error. Below is the first minute of the patient on the monitor. Ticks mark breaths a human annotator counted.</p>
        </div>
        <div ref={box} className="sheet mt-8 p-3 sm:p-5">
          <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Pulse waveform and the three breathing signals derived from it, first 60 seconds">
            {lanes.map((l, i) => (
              <g key={l.key}>
                {i > 0 && <line x1={0} x2={m.r} y1={m.t + lane * i} y2={m.t + lane * i} stroke="rgba(214,84,76,.25)" strokeDasharray="2 4" />}
                <foreignObject x={0} y={m.t + lane * i} width={m.l - 10} height={lane}>
                  <div className="lane-label flex h-full flex-col justify-center">
                    <span className="font-display text-[clamp(16px,2vw,22px)] font-extrabold uppercase leading-none text-ink">{l.name}</span>
                    <span className="mt-1 text-[11.5px] text-ink-2">{l.sub}</span>
                  </div>
                </foreignObject>
                <path className="draw" d={paths[i]} fill="none" stroke={i === 0 ? '#c4321f' : '#1257d4'} strokeWidth={i === 0 ? 1.4 : 2} strokeLinejoin="round" />
              </g>
            ))}
            {rec.breaths.filter(b => b <= 60).map(b => <line key={b} x1={x(b)} x2={x(b)} y1={m.b + 2} y2={m.b + 12} stroke="#1c1611" strokeWidth={1.6} />)}
            <line x1={m.l} x2={m.r} y1={m.b + 2} y2={m.b + 2} stroke="rgba(28,22,17,.3)" />
            {[0, 15, 30, 45, 60].map(t => <text key={t} x={x(t)} y={m.b + 26} textAnchor={t === 0 ? 'start' : t === 60 ? 'end' : 'middle'}>{t} s</text>)}
          </svg>
        </div>
      </div>
    </section>
  );
}

function States({ data }: { data: Data }) {
  const all = Object.values(data.records).flatMap(r => r.windows);
  const count = (s: string) => all.filter(w => stateOf(w) === s).length;
  const lim = data.metrics.config.abstain_threshold_bpm.toFixed(2);
  const cards = [
    { s: 'ok', color: '#4cc4ff', title: 'Answered', n: count('ok'), body: `Predicted error is within the ${lim} bpm limit and the reading is in the normal 12 to 20 range. The number glows blue.` },
    { s: 'outside', color: '#ff3b4a', title: 'Outside 12 to 20', n: count('outside'), body: 'It answered, and the reading is outside the normal range, so the number flashes red. This marks the reading. It is not an alarm.' },
    { s: 'declined', color: '#ffb648', title: 'Count by hand', n: count('declined'), body: `Predicted error is over ${lim} bpm, so it shows no number and hands the count back to the nurse.` },
  ];
  return (
    <section aria-labelledby="states-h" className="px-5 pb-24 pt-10 sm:px-8">
      <div className="mx-auto max-w-[1180px]">
        <p className="kicker m-0 text-[#b2402e]">Knowing when to stay quiet</p>
        <h2 id="states-h" className="m-0 mt-3 max-w-[18ch] font-display text-[clamp(40px,5.6vw,80px)] font-black uppercase leading-[.88] text-ink">A second model predicts how wrong the first will be</h2>
        <p className="mt-5 max-w-[70ch] text-[16px] text-ink-2">When the predicted error is too high, the monitor goes quiet instead of guessing. Across all {all.length} held-out windows the screen showed one of three states.</p>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {cards.map(c => (
            <SpotlightCard key={c.s} spotlightColor={c.color} theme="dark" className="!rounded-md !p-6" data-state={c.s}>
              <div className="flex items-center gap-3">
                <span className={`lamp ${c.s === 'outside' ? 'alarm' : ''}`} aria-hidden="true" />
                <span className="kicker text-white">{c.title}</span>
              </div>
              <p className="m-0 mt-5 font-display text-[88px] font-extrabold leading-[.85] num glow-text">{c.n}</p>
              <p className="m-0 mt-1 text-[13px] text-[#9fb3c1]">of {all.length} windows</p>
              <p className="m-0 mt-4 text-[14.5px] leading-relaxed text-[#c9d6df]">{c.body}</p>
            </SpotlightCard>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Story({ data }: { data: Data }) {
  const { rec } = useMonitor();
  if (!rec) return null;
  return (
    <div className="paper">
      <Problem rec={rec} />
      <Signals rec={rec} />
      <States data={data} />
    </div>
  );
}
