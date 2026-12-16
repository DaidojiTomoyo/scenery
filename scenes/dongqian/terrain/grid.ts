// Copernicus N29 E121 is a point grid. Distances here are the lengths of
// one WGS84 arc second at the origin, 121°39′50″ E, 29°46′01″ N.
export const grid = { width: 609, depth: 545, dx: 26.864147901456562, dz: 30.79125670745106 };

// scripts/dongqian.py stores signed decimetres above lake level. A byte
// count check also prevents an old cached 32 m grid from being misread.
export function readGrid(buffer: ArrayBuffer) {
  const count = grid.width * grid.depth;
  if (buffer.byteLength !== 2 * count) throw Error("Unexpected terrain extent");
  const data = new DataView(buffer);
  const heights = new Int16Array(count);
  for (let i = 0; i < count; i++) heights[i] = data.getInt16(2 * i, true);
  return heights;
}
