import BorderGlow from './rb/BorderGlow';
import Sweep from './Sweep';
import Threads from './rb/Threads';
import { Readout, REPO } from './Readout';
import { STATE_COLOR, STATE_TEXT, clock, fin, reduced, stateOf, whyOf, type Data } from './data';
import { useMonitor } from './monitor';

const wide = typeof window !== 'undefined' && window.innerWidth >= 700;

const GLOW = { ok: '199 100 65', outside: '355 100 62', declined: '36 100 64' };

export default function Console({ data }: { data: Data }) {
  const mon = useMonitor();
  const { rid, i, rec, w, state, playing } = mon;
  if (!rec || !w) return null;
  const ids = Object.keys(data.records).sort();
  const n = rec.windows.length;
  const lim = data.metrics.config.abstain_threshold_bpm.toFixed(2);
  const pe = w.predicted_error.toFixed(1);
  const color = STATE_COLOR[state];
  const declined = state === 'declined';
  const detail = declined
    ? `Predicted error ${pe} bpm is over the ${lim} bpm limit, so it shows no number. It would have said ${w.tidal.toFixed(1)}.`
    : `Predicted error ${pe} bpm, within the ${lim} bpm limit.` + (state === 'outside' ? ' This marks a reading outside the normal range. It is not an alarm.' : '');

  return (
    <section id="replay" aria-labelledby="replay-h" data-state={state} className="relative isolate overflow-x-clip px-4 pb-16 pt-8 sm:px-8 sm:pt-10">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-[520px] opacity-40 [mask-image:linear-gradient(black,transparent)]">
        <Threads color={color} amplitude={0.8} distance={0.2} lineCount={wide ? 28 : 14} thickness={1.2} speed={0.4} enableMouseInteraction={false} paused={reduced} />
      </div>
      <div className="mx-auto max-w-[1280px]">
        <div className="mb-6 grid gap-x-10 gap-y-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-end">
          <h1 id="replay-h" className="m-0 font-display text-[clamp(40px,5vw,68px)] font-black uppercase leading-[.88] text-white">Bedside replay</h1>
          <p className="m-0 text-[15px] text-[#9fb3c1]">Pick any of the {ids.length} held-out patients. The 8 minute recording replays at 4x, one estimate every 16 seconds, next to the human count and the chest monitor. Drag the strip at the bottom to stop on any window and see why it answered or stayed quiet.</p>
        </div>
        <p className="m-0 mb-5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-unsure/40 bg-unsure/10 px-4 py-2.5 text-[14px] text-[#f3dcb5]">
          <span><b className="text-unsure">Not for use on fast or slow breathing.</b> It is accurate in the normal 12 to 20 range and poor outside it, and it must not be used to raise or suppress alarms.</span>
          <a href={REPO} className="font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">Full method and results on GitHub</a>
        </p>

        <BorderGlow backgroundColor="#060d14" borderRadius={10} glowRadius={36} glowColor={GLOW[state]} colors={[color, color, '#ffffff']} glowIntensity={1.1} edgeSensitivity={20} animated={false}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-white/10 px-4 py-3 sm:px-5">
            <label className="flex items-center gap-3 text-[14px] font-semibold text-white">
              Held-out patient
              <select className="mon-select num" value={rid} onChange={e => mon.show(e.target.value)}>
                {ids.map(id => <option key={id} value={id}>Patient {id}</option>)}
              </select>
            </label>
            <span className="text-[13.5px] text-[#9fb3c1]">{rec.age != null ? `${rec.age} years,` : 'Age unknown,'} {rec.location.toUpperCase()}</span>
            <span className="num text-[13.5px] text-[#9fb3c1] sm:ml-auto"><b className="font-semibold text-white">{clock(w.start)} to {clock(w.start + 32)}</b>, estimate {i + 1} of {n}</span>
            <button type="button" onClick={() => mon.setPlaying(!playing)} className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-white/20 bg-white/5 px-4 font-semibold text-white hover:border-white/50">
              <svg viewBox="0 0 14 14" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
                {playing ? <><rect x="2" y="1" width="3.5" height="12" rx="1" /><rect x="8.5" y="1" width="3.5" height="12" rx="1" /></> : <path d="M3 1.6v10.8a.6.6 0 0 0 .9.5l8.8-5.4a.6.6 0 0 0 0-1L3.9 1.1a.6.6 0 0 0-.9.5z" />}
              </svg>
              {playing ? 'Pause' : 'Play'}
            </button>
          </div>

          <div className="grid lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="flex min-w-0 flex-col px-4 pb-3 pt-4 sm:px-5">
              <p className="m-0 text-[12.5px] text-[#9fb3c1]"><b className="kicker mr-2 glow-text !text-[12px]">Pleth</b>Finger clip waveform, first minute at live speed. Ticks are breaths a human marked.</p>
              <Sweep rec={rec} color={color} label="Pulse oximeter waveform drawn live" className="my-auto block h-[150px] w-full pt-2 sm:h-[230px]" glow={10} />
            </div>
            <div className="flex flex-col gap-3 border-t border-white/10 px-4 py-4 sm:px-5 lg:border-l lg:border-t-0" aria-live="polite">
              <Readout />
              <p className="m-0 text-[13px] leading-snug text-[#9fb3c1]">{detail}</p>
              <dl className="m-0 mt-auto grid grid-cols-2 gap-3 border-t border-white/10 pt-3">
                <div><dt className="text-[12.5px] text-[#9fb3c1]">Human count</dt><dd className="m-0 font-display text-[28px] font-bold num text-white">{w.ref.toFixed(1)}<small className="ml-1 font-sans text-[12px] font-medium text-[#9fb3c1]">bpm</small></dd></div>
                <div><dt className="text-[12.5px] text-[#9fb3c1]">Chest monitor</dt><dd className="m-0 font-display text-[28px] font-bold num text-white">{fin(w.monitor) ? <>{w.monitor.toFixed(1)}<small className="ml-1 font-sans text-[12px] font-medium text-[#9fb3c1]">bpm</small></> : 'Not available'}</dd></div>
              </dl>
            </div>
          </div>

          <div className="border-t border-white/10 px-4 py-4 sm:px-5" aria-live="polite">
            <p className="m-0 mb-2 text-[12.5px] text-[#9fb3c1]"><b className="mr-2 text-[14px] text-white">{declined ? 'Why it stayed quiet.' : 'Why it answered.'}</b>From the error model's inputs, not a diagnosis of the patient.</p>
            <ul className="m-0 grid list-none gap-1.5 p-0 text-[14px] text-[#dbe5ec]">
              {whyOf(data, rid, i).map(t => (
                <li key={t} className="flex gap-3 leading-snug"><span className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full" style={{ background: declined ? STATE_COLOR.declined : STATE_COLOR.ok }} aria-hidden="true" />{t}</li>
              ))}
            </ul>
          </div>

          <div className="border-t border-white/10 px-4 pb-5 pt-4 sm:px-5">
            <p className="m-0 mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-[#9fb3c1]">
              <span>The 8 minute recording, replayed at 4x. Drag or use the arrow keys to move.</span>
              <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-fine/60" />{STATE_TEXT.ok}</span>
              <span className="inline-flex items-center gap-1.5"><i className="hatch h-2.5 w-2.5 rounded-sm ring-1 ring-unsure/60" />Declined</span>
              <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-concern" />{STATE_TEXT.outside}</span>
            </p>
            <div className="cells relative flex h-8 gap-[3px] max-sm:gap-[2px]">
              {rec.windows.map((x, k) => {
                const s = stateOf(x);
                return <i key={k} aria-hidden="true" className={`flex-1 rounded-[2px] transition-transform ${s === 'declined' ? 'hatch ring-1 ring-inset ring-unsure/60' : s === 'outside' ? 'bg-concern' : 'bg-fine/55'} ${k === i ? 'scale-y-125 outline-2 outline-white' : ''}`} />;
              })}
              <input type="range" className="scrub" min={0} max={n - 1} step={1} value={i} aria-label="Estimate window" aria-valuetext={`Estimate ${i + 1} of ${n}, ${STATE_TEXT[state]}`} onChange={e => mon.inspect(+e.target.value)} />
            </div>
          </div>
        </BorderGlow>
      </div>
    </section>
  );
}
