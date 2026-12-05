import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { reduced, stateOf, type Data } from './data';

const STEP_MS = 4000;

export function useMonitorState(data: Data | null) {
  const [rid, setRid] = useState('12');
  const [i, setI] = useState(10);
  const [playing, setPlaying] = useState(!reduced);
  const rec = data?.records[rid];
  const n = rec?.windows.length ?? 1;

  useEffect(() => {
    if (!playing || !rec) return;
    const t = setTimeout(() => setI(k => (k + 1) % n), STEP_MS);
    return () => clearTimeout(t);
  }, [playing, i, n, rec]);

  const show = useCallback((next: string, at = 0) => {
    setRid(next);
    setI(Math.min(at, (data?.records[next].windows.length ?? 1) - 1));
  }, [data]);

  const inspect = useCallback((k: number) => {
    setPlaying(false);
    setI(k);
  }, []);

  const w = rec?.windows[Math.min(i, n - 1)];
  return { rid, i, playing, setPlaying, show, inspect, rec, w, state: w ? stateOf(w) : 'ok' as const };
}

export type Monitor = ReturnType<typeof useMonitorState>;
export const MonitorContext = createContext<Monitor | null>(null);
export const useMonitor = () => useContext(MonitorContext)!;

export function useWidth(ref: React.RefObject<Element | null>, fallback = 600) {
  const [w, setW] = useState(fallback);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width) || fallback));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref, fallback]);
  return w;
}

export function useVisible(ref: React.RefObject<Element | null>) {
  const [inView, setInView] = useState(true);
  const [shown, setShown] = useState(true);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    io.observe(ref.current);
    const vis = () => setShown(!document.hidden);
    document.addEventListener('visibilitychange', vis);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis); };
  }, [ref]);
  return inView && shown;
}
