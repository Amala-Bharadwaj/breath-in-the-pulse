import { STATE_TEXT } from './data';
import { useMonitor } from './monitor';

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
      <div className={`glow-text alarm my-3 flex h-[1em] items-center font-display font-extrabold num leading-none ${big ? 'text-[clamp(112px,17vw,240px)]' : 'text-[clamp(96px,11vw,150px)]'}`} aria-hidden="true">
        <span key={state === 'declined' ? 'off' : est} className="readout-in block">{state === 'declined' ? '--' : est}</span>
      </div>
      <p className="m-0 flex items-center gap-3 text-[15px] font-semibold text-white">
        <span className="lamp alarm" aria-hidden="true" />
        {STATE_TEXT[state]}
      </p>
    </div>
  );
}
