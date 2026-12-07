/**
 * Eases a scroll-driven value toward its target on every frame, so what it
 * drives glides instead of stepping with the wheel. `set` aims at a new target;
 * `snap` lands on it at once (first paint).
 */
export function createSmoother(apply: (value: number) => void, ease = 0.16) {
  let current = NaN;
  let target = 0;
  let raf = 0;

  const tick = () => {
    raf = 0;
    current += (target - current) * ease;
    if (Math.abs(target - current) < 0.0004) current = target;
    apply(current);
    if (current !== target) raf = requestAnimationFrame(tick);
  };

  return {
    set(next: number) {
      target = next;
      if (Number.isNaN(current)) current = next;
      if (!raf && current !== target) raf = requestAnimationFrame(tick);
    },
    snap(next: number) {
      target = current = next;
      apply(current);
    },
    /** Draw the current value again (the size of what it moves has changed). */
    refresh() {
      if (!Number.isNaN(current)) apply(current);
    },
    stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
  };
}
