import { useRef } from 'react';
import NumberFlow from '@number-flow/react';
import Threads from './rb/Threads';
import DecryptedText from './rb/DecryptedText';
import ClickSpark from './rb/ClickSpark';
import Noise from './rb/Noise';
import Sweep from './Sweep';
import { OURS, STATE_COLOR, STATE_TEXT, pct, type Data } from './data';
import { useMonitor, useVisible, useWidth } from './monitor';

export const REPO = 'https://github.com/Amala-Bharadwaj/tidal';

export function Readout({ big = false }: { big?: boolean }) {
  const { w, state } = useMonitor();
  if (!w) return null;
  const est = Math.round(w.tidal);
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3">
        <span className="kicker glow-text !text-[13px]">Resp</span>
        <span className="text-[13px] text-[#9fb3c1]">breaths per minute, from the finger clip</span>
      </div>
      <div className={`glow-text alarm flex h-[.86em] items-center font-display font-extrabold num leading-[.82] ${big ? 'text-[clamp(112px,19vw,280px)]' : 'text-[clamp(96px,11vw,150px)]'}`} aria-hidden="true">
        {state === 'declined'
          ? <span className="tracking-[.08em] opacity-80">--</span>
          : <NumberFlow value={est} />}
      </div>
      <p className="mt-2 flex items-center gap-3 text-[15px] font-semibold text-white">
        <span className="lamp alarm" aria-hidden="true" />
        {STATE_TEXT[state]}
      </p>
    </div>
  );
}

export default function Hero({ data }: { data: Data }) {
  const { rid, rec, state } = useMonitor();
  const ours = data.metrics.results[OURS];
  const wrap = useRef<HTMLElement>(null);
  const visible = useVisible(wrap);
  const width = useWidth(wrap, 1200);
  const color = STATE_COLOR[state];
  const go = () => document.getElementById('replay')?.scrollIntoView({ block: 'start' });

  return (
    <header ref={wrap} data-state={state} className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-night">
      <div className="absolute inset-0 -z-10 opacity-70">
        <Threads color={color} amplitude={1.1} distance={0.25} lineCount={width < 700 ? 18 : 36} thickness={1.4} speed={0.5} enableMouseInteraction={width >= 700} paused={!visible} />
      </div>
      <div aria-hidden="true" className="breathe alarm-soft absolute -z-10 left-1/2 top-[38%] h-[90vh] w-[120vw] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `radial-gradient(closest-side, color-mix(in srgb, ${color} 22%, transparent), transparent)` }} />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-gradient-to-t from-night via-night/70 to-transparent" />
      <Noise opacity={0.06} scanlines={0.25} fps={12} />

      <nav className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-3 px-5 pt-5 sm:px-8">
        <a href="#top" className="flex items-center gap-3 font-display text-lg font-bold uppercase tracking-[.12em] text-white no-underline">
          <svg viewBox="0 0 40 24" className="h-5 w-9" aria-hidden="true"><path d="M2 12h7l3-8 4 16 4-12 3 6h15" fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" /></svg>
          Breath in the Pulse
        </a>
        <p className="m-0 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[12.5px] text-[#c9d6df] backdrop-blur">
          Research prototype on a public ICU dataset. Not a medical device.
        </p>
      </nav>

      <div id="top" className="mx-auto grid w-full max-w-[1280px] flex-1 content-center gap-x-10 gap-y-6 px-5 pb-6 pt-8 [grid-template-areas:'a''r''b'] sm:px-8 sm:pt-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:[grid-template-areas:'a_r''b_r']">
        <div className="min-w-0 [grid-area:a]">
          <p className="kicker m-0 text-[#9fb3c1]">Held-out patient {rid}, replayed from the dataset</p>
          <h1 className="m-0 mt-4 font-display text-[clamp(64px,10.5vw,164px)] font-black uppercase leading-[.84] tracking-[-.01em] text-white">
            <DecryptedText text="Breath in" animateOn="view" sequential speed={40} characters="0123456789-=+~^" parentClassName="block" encryptedClassName="text-fine" />
            <DecryptedText text="the Pulse" animateOn="view" sequential speed={40} characters="0123456789-=+~^" parentClassName="block" className="glow-text" encryptedClassName="text-fine" />
          </h1>
        </div>
        <div className="min-w-0 [grid-area:b]">
          <p className="m-0 max-w-[60ch] text-[17px] leading-relaxed text-[#c9d6df]">
            It reads breathing rate from the finger clip alone, every 16 seconds. On held-out patients it answered on {pct(ours.coverage)} of windows with a mean error of {ours.mae_bpm.toFixed(2)} breaths per minute, about 30% lower than guessing the typical rate on those same windows, and on the rest it says count by hand. The wired chest monitor remains more accurate.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <ClickSpark sparkColor={color} sparkRadius={28} sparkCount={10} className="!h-auto !w-auto">
              <button type="button" onClick={go} className="min-h-[48px] cursor-pointer rounded-md border-0 px-6 font-display text-[17px] font-bold uppercase tracking-[.12em] text-night transition-transform hover:-translate-y-0.5" style={{ background: color, boxShadow: `0 0 28px -4px ${color}` }}>
                Open the bedside replay
              </button>
            </ClickSpark>
            <a href={REPO} className="inline-flex min-h-[48px] items-center rounded-md border border-white/20 px-5 text-[15px] font-semibold text-white no-underline hover:border-white/50">Code and full method on GitHub</a>
          </div>
        </div>
        <div className="min-w-0 self-center [grid-area:r] lg:justify-self-end" aria-live="polite">
          <Readout big />
        </div>
      </div>

      {rec && (
        <div className="relative h-[150px] w-full sm:h-[210px]">
          <Sweep rec={rec} color={color} label={`Pulse oximeter waveform of patient ${rid}, drawn live`} className="block h-full w-full" lineWidth={2.4} glow={18} />
          <span className="kicker absolute left-5 top-0 text-[11px] sm:left-8" style={{ color }}>Pleth</span>
        </div>
      )}
    </header>
  );
}
