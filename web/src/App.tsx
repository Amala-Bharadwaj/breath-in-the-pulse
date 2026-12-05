import { useEffect, useState } from 'react';
import type { Data } from './data';
import { MonitorContext, useMonitorState } from './monitor';
import Hero, { REPO } from './Hero';
import Proof from './Proof';
import Story from './Story';
import Console from './Console';
import Patient from './Patient';
import Ward from './Ward';
import Evaluation from './Evaluation';
import Stress from './Stress';

const HARMS = [
  ['Benefits', 'Ward and step-down patients who wear a pulse oximeter but whose breathing rate is counted by eye a few times a day, if at all. A rising rate is one of the earliest signs of deterioration.'],
  ['Harm from a low estimate', 'Missed tachypnoea delays escalation. The table above reports sensitivity for rates of 21 bpm and over; read it before trusting this for alarms.'],
  ['Harm from a high estimate', 'False alarms add to alarm fatigue.'],
  ['Not validated for', 'Children, ambulatory patients, motion, low perfusion, arrhythmia, or any device other than the ICU monitors in this dataset. 53 adult ICU patients is a small sample.'],
];

function Harms() {
  return (
    <section aria-labelledby="harms-h" className="px-5 pb-28 pt-24 sm:px-8">
      <div className="mx-auto max-w-[1180px]">
        <p className="kicker m-0 text-[#b2402e]">Read this first</p>
        <h2 id="harms-h" className="m-0 mt-3 font-display text-[clamp(40px,5.6vw,80px)] font-black uppercase leading-[.88] text-ink">Who benefits, and who could be harmed</h2>
        <p className="mt-5 max-w-[75ch] text-[16px] text-ink-2">Read this before trusting the numbers above for any clinical decision.</p>
        <dl className="sheet m-0 mt-8 grid overflow-hidden md:grid-cols-2">
          {HARMS.map(([t, d], j) => (
            <div key={t} className={`p-5 sm:p-6 ${j ? 'border-t border-[rgba(28,22,17,.1)]' : ''} ${j === 1 ? 'md:border-t-0 md:border-l' : ''} ${j === 3 ? 'md:border-l' : ''}`}>
              <dt className="font-display text-[22px] font-extrabold uppercase text-ink">{t}</dt>
              <dd className="m-0 mt-1 max-w-[60ch] text-ink-2">{d}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="overflow-hidden bg-night px-5 pb-10 pt-16 sm:px-8">
      <div className="mx-auto max-w-[1280px]">
        <div className="grid gap-6 md:grid-cols-3">
          <a href={REPO} className="group block rounded-md border border-white/15 p-5 text-white no-underline hover:border-fine">
            <span className="kicker text-fine">Repository</span>
            <span className="mt-2 block text-[17px] font-semibold">Code, data download and full method</span>
          </a>
          <a href={`${REPO}#readme`} className="group block rounded-md border border-white/15 p-5 text-white no-underline hover:border-fine">
            <span className="kicker text-fine">README</span>
            <span className="mt-2 block text-[17px] font-semibold">Evaluation, limitations and how to run it</span>
          </a>
          <p className="m-0 p-5 text-[14px] text-[#9fb3c1]">Data: BIDMC PPG and Respiration Dataset (PhysioNet, ODC-By 1.0). Research prototype on a public ICU dataset. Not a medical device.</p>
        </div>
        <p aria-hidden="true" className="m-0 mt-14 select-none whitespace-nowrap font-display text-[10.4vw] font-black uppercase leading-[.8] text-transparent [-webkit-text-stroke:1px_rgba(76,196,255,.35)]">Breath in the Pulse</p>
      </div>
    </footer>
  );
}

export default function App() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(false);
  const mon = useMonitorState(data);
  useEffect(() => {
    fetch('data.json').then(r => r.json()).then(setData).catch(() => setError(true));
  }, []);
  if (!data) return <div className="grid min-h-screen place-items-center bg-night text-[#9fb3c1]">{error ? 'The demo data could not be loaded.' : 'Loading the held-out recordings.'}</div>;
  return (
    <MonitorContext.Provider value={mon}>
      <Hero data={data} />
      <Proof data={data} />
      <main>
        <Story data={data} />
        <Console data={data} />
        <div className="paper">
          <Patient data={data} />
          <Ward data={data} />
          <Evaluation data={data} />
          <Stress data={data} />
          <Harms />
        </div>
      </main>
      <Footer />
    </MonitorContext.Provider>
  );
}
