// A stable stream keeps procedural meshes identical across scene loads and LODs.
export function nextSeed(seed: number) {
  return (Math.imul(seed, 1664525) + 1013904223) >>> 0;
}

export function randomSource(seed: number) {
  return () => {
    seed = nextSeed(seed);
    return seed / 4294967296;
  };
}
