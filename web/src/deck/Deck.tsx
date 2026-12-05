import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Threads from '../rb/Threads';
import Noise from '../rb/Noise';
import { reduced, type Data } from '../data';
import { SLIDES } from './slides';

const W = 1920, H = 1080;

function useScale() {
  const get = () => Math.min(innerWidth / W, innerHeight / H);
  const [s, setS] = useState(get);
  useEffect(() => {
    const on = () => setS(get());
    addEventListener('resize', on);
    return () => removeEventListener('resize', on);
  }, []);
  return s;
}

const startAt = () => Math.max(0, Math.min(SLIDES.length - 1, (parseInt(location.hash.slice(1)) || 1) - 1));

export default function Deck() {
  const [data, setData] = useState<Data | null>(null);
  const [k, setK] = useState(startAt);
  const s = useScale();
  const go = useCallback((d: number) => setK(i => Math.max(0, Math.min(SLIDES.length - 1, i + d))), []);

  useEffect(() => { fetch('data.json').then(r => r.json()).then(setData); }, []);
  useEffect(() => { history.replaceState(null, '', `#${k + 1}`); }, [k]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); go(1); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); go(-1); }
      else if (e.key === 'Home') setK(0);
      else if (e.key === 'End') setK(SLIDES.length - 1);
      else if (e.key === 'f' || e.key === 'F') {
        if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen();
      }
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [go]);

  const slide = SLIDES[k];
  return (
    <div className="fixed inset-0 overflow-hidden bg-night" onClick={e => go(e.shiftKey ? -1 : 1)}>
      <div className={`absolute inset-0 transition-opacity duration-700 ${slide.dark ? 'opacity-60' : 'opacity-0'}`} aria-hidden="true">
        <Threads color={slide.color} amplitude={1.1} distance={0.25} lineCount={36} thickness={1.4} speed={0.5} enableMouseInteraction={false} paused={!slide.dark || reduced} />
      </div>
      <div className="absolute left-1/2 top-1/2" style={{ width: W, height: H, transform: `translate(-50%, -50%) scale(${s})` }}>
        <AnimatePresence mode="wait">
          <motion.section
            key={k}
            aria-roledescription="slide"
            aria-label={`${k + 1} of ${SLIDES.length}: ${slide.label}`}
            className={`absolute inset-0 overflow-hidden ${slide.dark ? 'text-white' : 'paper'}`}
            style={slide.dark ? undefined : { backgroundSize: '60px 60px, 60px 60px, 12px 12px, 12px 12px' }}
            initial={reduced ? false : { opacity: 0, filter: 'blur(10px)' }}
            animate={{ opacity: 1, filter: 'blur(0px)' }}
            exit={reduced ? { opacity: 1 } : { opacity: 0, filter: 'blur(10px)' }}
            transition={{ duration: reduced ? 0 : 0.35 }}
          >
            {data && slide.render(data)}
          </motion.section>
        </AnimatePresence>
      </div>
      <Noise opacity={0.05} scanlines={0.2} fps={10} />
      <div className={`pointer-events-none absolute bottom-0 left-0 right-0 flex items-center gap-4 px-5 pb-3 text-[13px] ${slide.dark ? 'text-[#9fb3c1]' : 'text-ink-2'}`}>
        <span className="font-display text-[18px] font-bold uppercase tracking-[.12em]">Breath in the Pulse</span>
        <span className="h-[3px] flex-1 overflow-hidden rounded-full bg-current/15">
          <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${((k + 1) / SLIDES.length) * 100}%`, background: slide.color }} />
        </span>
        <span className="num font-display text-[18px] font-bold" aria-live="polite">{String(k + 1).padStart(2, '0')} / {String(SLIDES.length).padStart(2, '0')}</span>
        <span className="max-md:hidden">Arrow keys, space or click. F for fullscreen.</span>
      </div>
    </div>
  );
}
