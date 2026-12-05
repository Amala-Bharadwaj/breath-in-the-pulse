export interface Win {
  start: number;
  ref: number;
  tidal: number;
  predicted_error: number;
  answered: boolean;
  monitor: number | null;
}

export interface Rec {
  ppg: number[];
  ppg_hz: number;
  mod_hz: number;
  mod_t0: number;
  mods: { riiv: number[]; riav: number[]; rifv: number[] };
  breaths: number[];
  age: number | null;
  location: string;
  windows: Win[];
}

export interface Score {
  coverage: number;
  n_windows: number;
  mae_bpm: number;
  mae_95ci_subject_bootstrap: [number, number];
  within_2bpm: number;
  news2_band_agreement: number;
  tachypnoea_sensitivity: number | null;
  tachypnoea_specificity: number | null;
  n_tachypnoea_windows: number;
}

export interface Data {
  metrics: {
    config: {
      seed: number;
      abstain_threshold_bpm: number;
      train_subjects: string[];
      test_subjects: string[];
      n_test_windows: number;
    };
    results: Record<string, Score>;
    by_rate_band: Record<string, { n_windows: number; always: Score; abstaining: Score }>;
    risk_coverage: { threshold: number; coverage: number; mae_bpm: number }[];
  };
  records: Record<string, Rec>;
  why: {
    features: string[];
    typical: Record<string, number>;
    records: Record<string, { contrib: number[]; inputs: number[] }[]>;
  };
  stress: {
    levels: number[];
    summary: { noise: number; n_windows: number; answered: number; mae_always_bpm: number; mae_answered_bpm: number | null }[];
    records: Record<string, [number, number, number, number][][]>;
  };
}

export type State = 'ok' | 'outside' | 'declined';

export const OURS = 'Tidal, abstains on high predicted error';
export const label = (name: string) => name.replace(/^Tidal/, 'Breath in the Pulse');
export const pct = (v: number | null | undefined) => (v == null ? '-' : `${Math.round(v * 100)}%`);
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export const news2 = (r: number) => (r < 8.5 ? 3 : r < 11.5 ? 1 : r < 20.5 ? 0 : r < 24.5 ? 2 : 3);

export function stateOf(w: Win): State {
  const e = Math.round(w.tidal);
  return !w.answered ? 'declined' : e < 12 || e > 20 ? 'outside' : 'ok';
}

export const STATE_TEXT: Record<State, string> = {
  ok: 'Answered',
  outside: 'Outside the normal 12 to 20 range',
  declined: 'Declined, count by hand',
};

export const STATE_COLOR: Record<State, string> = {
  ok: '#4cc4ff',
  outside: '#ff3b4a',
  declined: '#ffb648',
};

const SIGNAL: Record<string, string> = { riiv: 'baseline', riav: 'pulse amplitude', rifv: 'pulse timing' };

export function reason(f: string, v: number, t: number) {
  const [kind, sig] = f.split('_');
  const share = (x: number) => `${Math.round(x * 100)}%`;
  if (kind === 'rr') return `The ${SIGNAL[sig]} signal reads ${v.toFixed(1)} breaths per minute`;
  if (kind === 'q') return `The ${SIGNAL[sig]} rhythm is ${v < t ? 'weaker' : 'clearer'} than usual, with ${share(v)} of its power at one rate (typical ${share(t)})`;
  if (f === 'hr') return `Heart rate is ${Math.round(v)} beats per minute (typical ${Math.round(t)})`;
  if (f === 'spread') return `The three breathing signals ${v > t ? 'disagree' : 'agree'}, with a spread of ${v.toFixed(1)} bpm (typical ${t.toFixed(1)})`;
  if (f === 'min_pair_diff') return `The closest two signals are ${v.toFixed(1)} bpm apart (typical ${t.toFixed(1)})`;
  return `The baseline and pulse amplitude signals are ${v.toFixed(1)} bpm apart (typical ${t.toFixed(1)})`;
}

export function whyOf(data: Data, rid: string, i: number) {
  const row = data.why.records[rid][i];
  const declined = !data.records[rid].windows[i].answered;
  return row.contrib
    .map((c, k) => [c, k] as const)
    .filter(([c]) => (declined ? c > 0 : c < 0))
    .sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]))
    .slice(0, 2)
    .map(([c, k]) => {
      const f = data.why.features[k];
      return `${reason(f, row.inputs[k], data.why.typical[f])}, which ${c > 0 ? 'raised' : 'lowered'} the predicted error by ${Math.abs(c).toFixed(1)} bpm.`;
    });
}

export const fin = (v: number | null): v is number => v != null && Number.isFinite(v);

export const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
