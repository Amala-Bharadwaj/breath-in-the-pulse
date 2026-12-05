import CountUp from './rb/CountUp';
import { OURS, type Data } from './data';

const SAME = { guess: 1.93, monitor: 1.04 };

export default function Proof({ data }: { data: Data }) {
  const r = data.metrics.results;
  const ours = r[OURS];
  const always = r['Tidal, always answers'];
  const guess = r['Constant (training median)'];
  const total = data.metrics.config.n_test_windows;
  const monitor = Object.entries(r).find(([n]) => n.startsWith('Bedside'))![1];
  const cards = [
    { tone: 'text-fine', label: 'Breath in the Pulse', value: ours.mae_bpm, note: 'Finger clip only. Says count by hand on the other windows.' },
    { tone: 'text-[#d7c7b5]', label: 'Guessing the typical rate', value: SAME.guess, note: 'The median rate of the training patients, given every time.' },
    { tone: 'text-[#ff9a6b]', label: 'Wired chest monitor', value: SAME.monitor, note: 'A different sensor on the chest. Still more accurate.' },
  ];
  return (
    <section aria-labelledby="proof-h" className="relative border-t border-white/10 bg-night-2">
      <div className="mx-auto max-w-[1280px] px-5 py-16 sm:px-8 sm:py-20">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.1fr)] lg:gap-12">
          <div>
            <p className="kicker m-0 text-fine">Against current practice</p>
            <h2 id="proof-h" className="m-0 mt-3 font-display text-[clamp(34px,4vw,52px)] font-extrabold uppercase leading-[.95] text-white">Mean error on the same {ours.n_windows} answered windows</h2>
            <p className="mt-4 text-[15px] text-[#9fb3c1]">
              It answered {ours.n_windows} of {total} held-out windows ({Math.round(ours.coverage * 100)}%). Each method below is scored on exactly those windows, in breaths per minute, lower is better.
            </p>
          </div>
          <div className="grid content-start gap-3 sm:grid-cols-3">
            {cards.map(c => (
              <div key={c.label} className="relative overflow-hidden rounded-md border border-white/10 bg-[repeating-linear-gradient(135deg,rgba(255,255,255,.025)_0_1px,transparent_1px_9px)] p-5">
                <p className="m-0 text-[13px] font-semibold text-[#c9d6df]">{c.label}</p>
                <p className={`m-0 mt-3 font-display text-[64px] font-extrabold leading-none num ${c.tone}`}>
                  <CountUp to={c.value} decimals={2} duration={1.4} />
                  <span className="ml-2 font-sans text-[15px] font-medium text-[#9fb3c1]">bpm</span>
                </p>
                <p className="m-0 mt-3 text-[13.5px] leading-snug text-[#9fb3c1]">{c.note}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-8 max-w-[90ch] border-t border-white/10 pt-5 text-[14px] text-[#9fb3c1]">
          On all {total} windows, if it had to answer every time, its error would be {always.mae_bpm.toFixed(2)} bpm, against {guess.mae_bpm.toFixed(2)} for guessing and {monitor.mae_bpm.toFixed(2)} for the chest monitor. Declining on the windows it expects to get wrong is what brings its error down.
        </p>
      </div>
    </section>
  );
}
