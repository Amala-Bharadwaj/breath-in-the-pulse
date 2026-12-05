import { useEffect, useRef, useState } from 'react';
import type { ECharts } from 'echarts/core';

import { OURS, label, pct, reduced, type Data } from './data';
import { useWidth } from './monitor';
import { Axes } from './Patient';
import { tipProps } from './tip';

const INK = '#1c1611', INK2 = '#5a4e44', EST = '#1257d4', MON = '#cc4b17', MUTED = '#8c7f74', SIGNAL = '#3f5563';

function ErrorChart({ data }: { data: Data }) {
  const ref = useRef<HTMLDivElement>(null);
  const W = useWidth(ref, 900);
  const chart = useRef<ECharts | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    import('./echarts').then(({ default: echarts }) => {
      if (!alive || !ref.current) return;
      const narrow = W < 600;
      const rows = Object.entries(data.metrics.results).map(([name, s]) => ({ name, s })).sort((a, b) => a.s.mae_bpm - b.s.mae_bpm);
      const color = (n: string) => (n === OURS ? EST : n.startsWith('Bedside') ? MON : n.startsWith('Second human') ? MUTED : SIGNAL);
      const font = { fontFamily: 'Instrument Sans Variable, sans-serif', color: INK2, fontSize: 12 };
      chart.current = chart.current ?? echarts.init(ref.current, null, { renderer: 'svg' });
      chart.current.setOption<any>({
        animation: !reduced, animationDuration: 700, animationEasing: 'cubicOut',
        grid: { left: 0, right: narrow ? 34 : 24, top: narrow ? 36 : 22, bottom: 24, containLabel: true },
        tooltip: {
          trigger: 'item', backgroundColor: '#0b1218', borderWidth: 0, padding: [8, 10],
          textStyle: { color: '#fff', fontSize: 12.5, fontFamily: font.fontFamily },
          formatter: (p: { dataIndex: number }) => { const s = rows[p.dataIndex].s; return `${label(rows[p.dataIndex].name)}<br>MAE <b>${s.mae_bpm.toFixed(2)}</b> bpm, 95% CI ${s.mae_95ci_subject_bootstrap.join(' to ')}<br>Answered ${pct(s.coverage)}`; },
        },
        xAxis: { type: 'value', min: 0, name: 'bpm', nameLocation: 'end', nameGap: 8, nameTextStyle: font, axisLabel: font, splitLine: { lineStyle: { color: 'rgba(214,84,76,.2)' } } },
        yAxis: {
          type: 'category', inverse: true, data: rows.map(d => label(d.name)), axisTick: { show: false },
          axisLine: { lineStyle: { color: 'rgba(28,22,17,.35)' } },
          axisLabel: { ...font, color: INK, fontSize: narrow ? 11 : 12.5, width: narrow ? 120 : 320, overflow: 'break', lineHeight: 15 },
        },
        series: [
          {
            type: 'custom', silent: true, z: 1,
            renderItem: (_: unknown, api: { value: (i: number) => number; coord: (v: number[]) => number[] }) => {
              const lo = api.coord([api.value(1), api.value(0)]), hi = api.coord([api.value(2), api.value(0)]);
              const c = color(rows[api.value(0)].name);
              return { type: 'group', children: [
                { type: 'rect', shape: { x: lo[0], y: lo[1] - 4, width: hi[0] - lo[0], height: 8, r: 4 }, style: { fill: c, opacity: 0.16 } },
                { type: 'line', shape: { x1: lo[0], y1: lo[1], x2: hi[0], y2: hi[1] }, style: { stroke: c, lineWidth: 2, opacity: 0.55 } },
              ] };
            },
            encode: { x: [1, 2], y: 0 },
            data: rows.map((d, i) => [i, ...d.s.mae_95ci_subject_bootstrap]),
          },
          {
            type: 'scatter', z: 2, symbolSize: (_: unknown, p: { dataIndex: number }) => (rows[p.dataIndex].name === OURS ? 14 : 10),
            data: rows.map(d => ({ value: d.s.mae_bpm, itemStyle: { color: color(d.name), borderColor: '#fffaf2', borderWidth: 2, shadowBlur: d.name === OURS ? 12 : 0, shadowColor: EST }, label: { fontWeight: d.name === OURS ? 700 : 500, color: d.name === OURS ? EST : INK2 } })),
            label: { show: true, position: 'top', distance: 4, formatter: (p: { value: number }) => p.value.toFixed(2), fontFamily: font.fontFamily, fontSize: 12 },
          },
        ],
      }, true);
      chart.current.resize();
    }).catch(() => setFailed(true));
    return () => { alive = false; };
  }, [data, W]);

  useEffect(() => () => chart.current?.dispose(), []);
  if (failed) return null;
  return <div ref={ref} className="h-[440px] w-full max-sm:h-[580px]" role="img" aria-label="Mean absolute error with 95% confidence interval for each method" />;
}

function Risk({ data }: { data: Data }) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box, 500);
  const curve = data.metrics.risk_coverage;
  const m = { l: 40, r: W - 16, t: 26, b: 218 };
  const ymax = Math.ceil(Math.max(...curve.map(d => d.mae_bpm)));
  const x = (v: number) => m.l + v * (m.r - m.l), y = (v: number) => m.b - (v / ymax) * (m.b - m.t);
  const yt: number[] = []; for (let v = 0; v <= ymax; v += Math.max(1, Math.round(ymax / 5))) yt.push(v);
  const lim = data.metrics.config.abstain_threshold_bpm;
  return (
    <div ref={box}>
      <svg className="chart" viewBox={`0 0 ${W} 260`} role="img" aria-label="Risk coverage curve">
        <Axes x={x} y={y} yt={yt} xt={[0, 0.25, 0.5, 0.75, 1]} fmt={t => `${t * 100}%`} m={m} />
        <text x={(m.l + m.r) / 2} y={m.b + 38} textAnchor="middle">share of windows answered</text>
        <text x={4} y={12}>MAE, bpm</text>
        <path d={curve.map((d, i) => `${i ? 'L' : 'M'}${x(d.coverage).toFixed(1)},${y(d.mae_bpm).toFixed(1)}`).join('')} fill="none" stroke={EST} strokeWidth={2.2} strokeLinejoin="round" />
        {curve.map(d => {
          const pre = Math.abs(d.threshold - lim) < 1e-3;
          return (
            <g key={d.threshold}>
              {pre && <circle cx={x(d.coverage)} cy={y(d.mae_bpm)} r={7} fill={EST} stroke="#fffaf2" strokeWidth={2} />}
              <circle cx={x(d.coverage)} cy={y(d.mae_bpm)} r={9} fill="transparent" {...tipProps(() => `Predicted error ≤ ${d.threshold.toFixed(2)} bpm<br>Answers ${Math.round(d.coverage * 100)}%<br>MAE ${d.mae_bpm.toFixed(2)} bpm`)} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function Evaluation({ data }: { data: Data }) {
  const r = data.metrics.results, c = data.metrics.config, ours = r[OURS];
  const caught = Math.round((ours.tachypnoea_sensitivity ?? 0) * ours.n_tachypnoea_windows);
  return (
    <section aria-labelledby="eval-h" className="px-5 pt-24 sm:px-8">
      <div className="mx-auto max-w-[1180px]">
        <p className="kicker m-0 text-[#b2402e]">Results</p>
        <h2 id="eval-h" className="m-0 mt-3 font-display text-[clamp(40px,5.6vw,80px)] font-black uppercase leading-[.88] text-ink">Held-out evaluation</h2>
        <p className="mt-5 max-w-[75ch] text-[16px] text-ink-2">{c.train_subjects.length} patients for training, {c.test_subjects.length} held out (seed {c.seed}); {c.n_test_windows} test windows. CI: bootstrap over patients. Tachypnoea = 21+ bpm, the NEWS2 threshold for scoring.</p>

        <div className="sheet mt-8 p-4 sm:p-6">
          <p className="m-0 text-[15.5px] font-bold">Mean absolute error on held-out patients</p>
          <p className="m-0 mb-3 mt-1 text-[13.5px] text-ink-2">Each dot is a method's mean error in breaths per minute; the bar is its 95% confidence interval from bootstrapping patients. Lower is better. Methods that decline some windows are scored only on the windows they answered.</p>
          <ErrorChart data={data} />
        </div>

        <div className="sheet mt-4 overflow-x-auto p-4 sm:p-6">
          <table className="data min-w-[720px]">
            <thead><tr><th>Method (held-out patients)</th><th>Answered</th><th>MAE, bpm [95% CI]</th><th>Within ±2 bpm</th><th>Same NEWS2 band</th><th>Tachypnoea sens.</th><th>Spec.</th></tr></thead>
            <tbody>
              {Object.entries(r).map(([name, s]) => (
                <tr key={name} className={name === OURS ? 'ours' : name.startsWith('Second human') ? 'ref' : ''}>
                  <td>
                    {name === OURS && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-est align-[1px]" aria-hidden="true" />}
                    {name.startsWith('Bedside') && <span className="mr-2 inline-block w-3 border-t-2 border-dashed border-mon align-[4px]" aria-hidden="true" />}
                    {label(name)}
                  </td>
                  <td>{pct(s.coverage)}</td>
                  <td>{s.mae_bpm.toFixed(2)} <span className="ci">[{s.mae_95ci_subject_bootstrap.join(' to ')}]</span></td>
                  <td>{pct(s.within_2bpm)}</td>
                  <td>{pct(s.news2_band_agreement)}</td>
                  <td>{pct(s.tachypnoea_sensitivity)}</td>
                  <td>{pct(s.tachypnoea_specificity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="sheet p-4 sm:p-6">
            <p className="m-0 text-[15.5px] font-bold">Accuracy against how often it answers</p>
            <p className="m-0 mb-3 mt-1 text-[13.5px] text-ink-2">A stricter threshold on predicted error gives fewer answers and a smaller error. The dot marks the operating point, fixed on training patients to answer 80% of windows.</p>
            <Risk data={data} />
          </div>
          <div id="limits" className="sheet relative overflow-hidden p-4 sm:p-6">
            <div className="absolute inset-y-0 left-0 w-1.5 bg-concern" aria-hidden="true" />
            <p className="kicker m-0 text-[#b2402e]">Limitation</p>
            <p className="m-0 mt-2 text-[15.5px] font-bold">Where it stops being useful</p>
            <p className="m-0 mb-3 mt-1 text-[13.5px] text-ink-2">Split by the true breathing rate. Breath in the Pulse answers least, and is least accurate, exactly where it matters most.</p>
            <div className="overflow-x-auto">
              <table className="data [&_th]:whitespace-normal">
                <thead><tr><th>True rate</th><th>Windows</th><th>Answered</th><th>MAE if always answering</th><th>MAE when answering</th></tr></thead>
                <tbody>
                  {Object.entries(data.metrics.by_rate_band).map(([name, s]) => {
                    const edge = !name.startsWith('12');
                    return (
                      <tr key={name}>
                        <td className="min-w-[8em]">{name}</td>
                        <td>{s.n_windows}</td>
                        <td className={edge ? 'font-semibold text-[#b2271a]' : ''}>{pct(s.abstaining.coverage)}</td>
                        <td className={edge ? 'font-semibold text-[#b2271a]' : ''}>{s.always.mae_bpm.toFixed(2)}</td>
                        <td className={edge ? 'font-semibold text-[#b2271a]' : ''}>{s.abstaining.mae_bpm.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="m-0 mt-4 border-t border-[rgba(28,22,17,.12)] pt-3 text-[14px] text-ink">On fast breathing (21 bpm and over), it caught {caught} of the {ours.n_tachypnoea_windows} windows it answered, so it should not be used to raise or suppress alarms yet. It mostly declines to answer there rather than guessing.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
