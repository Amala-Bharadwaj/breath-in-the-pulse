import { useEffect, useRef } from 'react';
import { reduced, type Rec } from './data';
import { useVisible } from './monitor';

interface Props {
  rec: Rec;
  color: string;
  className?: string;
  label: string;
  lineWidth?: number;
  glow?: number;
  ticks?: boolean;
}

export default function Sweep({ rec, color, className = '', label, lineWidth = 2, glow = 14, ticks = true }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const visible = useVisible(ref);
  const colorRef = useRef(color);
  colorRef.current = color;

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    const { ppg, ppg_hz, breaths } = rec;
    const lo = Math.min(...ppg), hi = Math.max(...ppg);
    const t0 = performance.now();
    let W = 0, H = 0, span = 10, raf = 0;

    const size = () => {
      const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
      W = r.width; H = r.height; span = W < 640 ? 6 : 10;
      cv.width = Math.round(W * d); cv.height = Math.round(H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.lineJoin = ctx.lineCap = 'round';
    };
    const pad = ticks ? 26 : 10;
    const pt = (k: number): [number, number] => [
      ((k / ppg_hz) % span) / span * W,
      8 + (1 - (ppg[((k % ppg.length) + ppg.length) % ppg.length] - lo) / (hi - lo)) * (H - pad - 8),
    ];
    const stroke = (from: number, to: number, alpha: number) => {
      if (to <= from) return;
      ctx.beginPath();
      let [px] = pt(from);
      ctx.moveTo(...pt(from));
      for (let k = from + 1; k <= to; k++) {
        const [x, y] = pt(k);
        if (x < px) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        px = x;
      }
      ctx.globalAlpha = alpha;
      ctx.stroke();
    };
    const draw = (head: number, live: boolean) => {
      const c = colorRef.current, n = Math.round(span * ppg_hz), gap = Math.round(0.6 * ppg_hz);
      const sweepStart = head - (head % n);
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = c;
      ctx.lineWidth = lineWidth;
      ctx.shadowColor = c;
      ctx.shadowBlur = glow;
      stroke(Math.max(0, head - n + gap), sweepStart - 1, 0.35);
      stroke(sweepStart, head, 1);
      if (live) {
        const [x, y] = pt(head);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#fff';
        ctx.shadowBlur = glow * 1.6;
        ctx.beginPath(); ctx.arc(x, y, lineWidth + 1.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.shadowBlur = 0;
      if (ticks) {
        ctx.globalAlpha = 0.75;
        ctx.strokeStyle = 'rgba(220,236,245,.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const from = Math.max(0, head - n + gap) / ppg_hz, to = head / ppg_hz, period = ppg.length / ppg_hz;
        for (let t = Math.floor(from / period) * period; t <= to; t += period)
          for (const b of breaths) {
            const at = t + b;
            if (at < from || at > to) continue;
            const x = ((at % span) / span) * W;
            ctx.moveTo(x, H - 14); ctx.lineTo(x, H - 4);
          }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    size();
    const ro = new ResizeObserver(() => { size(); if (reduced || !visible) draw(Math.round(span * ppg_hz) - 1, false); });
    ro.observe(cv);
    if (reduced || !visible) {
      draw(Math.round(span * ppg_hz) - 1, false);
    } else {
      const frame = () => {
        draw(Math.floor((performance.now() - t0) / 1000 * ppg_hz), true);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    }
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [rec, visible, lineWidth, glow, ticks]);

  return <canvas ref={ref} className={className} role="img" aria-label={label} />;
}
