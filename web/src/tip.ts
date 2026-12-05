let el: HTMLDivElement | null = null;

export function showTip(ev: { clientX: number; clientY: number }, html: string) {
  if (!el) {
    el = document.createElement('div');
    el.className = 'tip';
    el.setAttribute('role', 'tooltip');
    document.body.appendChild(el);
  }
  el.innerHTML = html;
  el.style.display = 'block';
  const w = el.offsetWidth, h = el.offsetHeight;
  el.style.left = `${Math.max(8, Math.min(ev.clientX + 14, innerWidth - w - 8))}px`;
  el.style.top = `${ev.clientY + 14 + h > innerHeight ? ev.clientY - h - 10 : ev.clientY + 14}px`;
}

export function hideTip() {
  if (el) el.style.display = 'none';
}

export const tipProps = (html: () => string) => ({
  onPointerMove: (e: React.PointerEvent) => showTip(e, html()),
  onPointerDown: (e: React.PointerEvent) => showTip(e, html()),
  onPointerLeave: hideTip,
});
