import { clock, stateOf, type Data } from './data';
import { useMonitor } from './monitor';

export default function Ward({ data }: { data: Data }) {
  const mon = useMonitor();
  const ids = Object.keys(data.records).sort();
  const now = mon.w?.start ?? 0;
  return (
    <section aria-labelledby="ward-h" className="border-t border-white/10 px-4 py-16 sm:px-8">
      <div className="mx-auto max-w-[1180px]">
        <h2 id="ward-h" className="m-0 font-display text-[clamp(34px,4vw,52px)] font-black uppercase leading-[.9] text-white">Ward view</h2>
        <p className="mt-3 max-w-[80ch] text-[15px] text-[#9fb3c1]">All {ids.length} held-out patients on the monitor's replay clock, one card per bed. When it is not sure, the card hands the count back to the nurse instead of showing a number. Choose a bed to put it on the monitor. This is a design sketch and has not been tested with nurses.</p>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(170px,1fr))]">
          {ids.map(id => {
            const ws = data.records[id].windows, j = Math.max(0, ws.findLastIndex(d => d.start <= now + 1)), w = ws[j];
            const seen = ws.slice(0, j + 1), ok = seen.filter(d => d.answered).length;
            const s = stateOf(w), est = Math.round(w.tidal), sure = w.answered, active = id === mon.rid;
            return (
              <button key={id} type="button" data-state={s} aria-pressed={active}
                aria-label={`Bed ${id}: ${sure ? `${est} breaths per minute, estimate only, not for NEWS2 scoring` : 'not sure, count by hand'}`}
                onClick={() => mon.show(id, mon.i)}
                className={`bed grid min-h-[44px] cursor-pointer content-start gap-2 rounded-md border-0 bg-[#08121b] p-3.5 text-left font-sans text-white transition-transform hover:-translate-y-0.5 ${active ? 'ring-2 ring-[var(--state)] ring-offset-2 ring-offset-night' : 'ring-1 ring-white/10'}`}
                style={{ boxShadow: s === 'ok' ? '0 10px 30px -18px rgba(76,196,255,.8)' : undefined }}>
                <span className="flex justify-between text-[12.5px] font-semibold text-[#9fb3c1]"><span>Bed {id}</span><span className="num">{clock(now + 32)}</span></span>
                {sure
                  ? <span className={`glow-text font-display text-[46px] font-extrabold leading-[.9] num ${s === 'outside' ? 'alarm' : ''}`}>{est}<small className="ml-1 font-sans text-[12.5px] font-medium text-[#9fb3c1] [text-shadow:none]">bpm</small></span>
                  : <span className="font-display text-[30px] font-extrabold uppercase leading-[46px] text-unsure">Not sure</span>}
                <span className={`text-[12.5px] ${sure ? 'text-[#9fb3c1]' : 'font-semibold text-white'}`}>{sure ? 'Estimate only. Not for NEWS2 scoring.' : 'Count by hand'}</span>
                <span className="flex h-1.5 gap-px" aria-hidden="true">
                  {ws.map((d, k) => <i key={k} className={`flex-1 rounded-[1px] ${k > j ? 'bg-white/10' : d.answered ? 'bg-fine/70' : 'hatch'}`} />)}
                </span>
                <span className="text-[12px] text-[#7f95a4] num">Answered {ok} of {seen.length} checks so far</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
