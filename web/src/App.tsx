import { useEffect, useState } from 'react';
import type { Data } from './data';
import { STATE_COLOR } from './data';
import { MonitorContext, useMonitorState } from './monitor';
import { REPO } from './Readout';
import Noise from './rb/Noise';
import Console from './Console';
import Ward from './Ward';
import Stress from './Stress';

function TopBar({ color }: { color: string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-night/85 backdrop-blur">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 sm:px-8">
        <a href="./" className="flex items-center gap-3 font-display text-[18px] font-bold uppercase tracking-[.12em] text-white no-underline">
          <svg viewBox="0 0 40 24" className="h-5 w-9" aria-hidden="true"><path d="M2 12h7l3-8 4 16 4-12 3 6h15" fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 6px ${color})`, transition: 'stroke .4s' }} /></svg>
          Breath in the Pulse
        </a>
        <p className="m-0 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[12.5px] text-[#c9d6df]">Research prototype on a public ICU dataset. Not a medical device.</p>
        <a href={REPO} className="ml-auto text-[13.5px] font-semibold text-[#c9d6df] no-underline hover:text-white max-sm:hidden">GitHub</a>
      </div>
    </header>
  );
}

export default function App() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(false);
  const mon = useMonitorState(data);
  useEffect(() => {
    fetch('data.json').then(r => r.json()).then(setData).catch(() => setError(true));
  }, []);
  return (
    <MonitorContext.Provider value={mon}>
      <TopBar color={STATE_COLOR[mon.state]} />
      <Noise opacity={0.04} scanlines={0.2} fps={10} fixed />
      {data ? (
        <main>
          <Console data={data} />
          <Ward data={data} />
          <Stress data={data} />
        </main>
      ) : (
        <div className="grid min-h-[60vh] place-items-center text-[#9fb3c1]">{error ? 'The demo data could not be loaded.' : 'Loading the held-out recordings.'}</div>
      )}
      <footer className="border-t border-white/10 px-4 py-8 text-[13.5px] text-[#9fb3c1] sm:px-8">
        <div className="mx-auto flex max-w-[1280px] flex-wrap gap-x-6 gap-y-2">
          <span>Data: BIDMC PPG and Respiration Dataset (PhysioNet, ODC-By 1.0).</span>
          <a href={REPO} className="text-white underline decoration-white/40 underline-offset-4">Code and full method on GitHub</a>
          <a href="deck.html" className="text-white underline decoration-white/40 underline-offset-4">Slides</a>
        </div>
      </footer>
    </MonitorContext.Provider>
  );
}
