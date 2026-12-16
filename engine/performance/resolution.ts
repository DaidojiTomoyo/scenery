// Count only consecutive interactive frames. Idle throttling, modal pauses and
// single long tasks must not be mistaken for sustained GPU load.
export function adaptiveResolution() {
  let level = 0;
  let samples = 0;
  let slow = 0;
  let fast = 0;

  return {
    get scale() {
      return [1, 0.85, 0.72][level];
    },
    sample(interval: number) {
      if (interval <= 0 || interval > 120) {
        samples = slow = fast = 0;
        return false;
      }
      samples++;
      if (interval > 21) slow++;
      if (samples < 40) return false;

      const previous = level;
      // Drop a step after sustained misses; require six stable windows to recover.
      if (slow >= 10) level = Math.min(2, level + 1);
      fast = slow <= 1 && level > 0 ? fast + 1 : 0;
      if (fast === 6) {
        level--;
        fast = 0;
      }
      samples = slow = 0;
      return level !== previous;
    },
  };
}
