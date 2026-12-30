import { flushSync } from 'react-dom';

// Organic reveal inspired by the 000h theme toggle by Cojeev (MIT).
let active: { transition: ViewTransition; target: 'dark' | 'light' } | undefined;

function revealFrames(button: HTMLElement) {
  const bounds = button.getBoundingClientRect();
  const x = bounds.left + bounds.width / 2;
  const y = bounds.top + bounds.height / 2;
  const reach =
    Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) * 1.2;
  // Matching quadratic segments let CSS interpolate the outline between snapshots.
  return [0, 0.5, 1].map((progress) => {
    const points = Array.from({ length: 16 }, (_, i) => {
      const angle = (i * Math.PI) / 8;
      const ripple =
        0.075 * Math.sin(3 * angle + progress) + 0.035 * Math.cos(5 * angle - progress);
      const radius = reach * progress * (1 + ripple);
      return { x: x + radius * Math.cos(angle), y: y + radius * Math.sin(angle) };
    });
    const midpoint = (i: number) => {
      const a = points[i],
        b = points[(i + 1) % points.length];
      return `${Math.round((a.x + b.x) / 2)} ${Math.round((a.y + b.y) / 2)}`;
    };
    const curve = points
      .map((point, i) => `Q${Math.round(point.x)} ${Math.round(point.y)} ${midpoint(i)}`)
      .join('');
    return `path("M${midpoint(points.length - 1)}${curve}Z")`;
  });
}

export function toggleTheme(
  button: HTMLElement,
  current: string | undefined,
  setTheme: (theme: string) => void,
) {
  const target = (active?.target ?? current) === 'dark' ? 'light' : 'dark';
  if (active) {
    active.target = target;
    active.transition.skipTransition();
    setTheme(target);
    return;
  }
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (
    motion.matches ||
    document.hidden ||
    !document.startViewTransition ||
    !CSS.supports('clip-path', 'path("M0 0Q1 0 1 1Z")')
  ) {
    setTheme(target);
    return;
  }

  const root = document.documentElement;
  const frames = revealFrames(button);
  let transition: ViewTransition;
  try {
    transition = document.startViewTransition(() => {
      if (active?.transition !== transition) return;
      const next = active.target;
      flushSync(() => setTheme(next));
    });
  } catch {
    setTheme(target);
    return;
  }
  active = { transition, target };
  frames.forEach((path, i) => root.style.setProperty(`--theme-frame-${i}`, path));
  root.dataset.themeReveal = '';
  const events = new AbortController();
  const stop = () => transition.skipTransition();
  const options = { signal: events.signal };
  window.addEventListener('resize', stop, options);
  document.addEventListener('scroll', stop, { ...options, capture: true, passive: true });
  document.addEventListener('visibilitychange', stop, options);
  motion.addEventListener('change', stop, options);
  // A skipped transition still runs its update callback but rejects ready.
  void transition.ready.catch(() => {});
  const cleanup = () => {
    events.abort();
    active = undefined;
    delete root.dataset.themeReveal;
    frames.forEach((_, i) => root.style.removeProperty(`--theme-frame-${i}`));
  };
  void transition.finished.then(cleanup, cleanup);
}
