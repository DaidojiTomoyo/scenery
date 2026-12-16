import survey from "@/public/summer-palace/paths.json";

export const grid = survey.grid as {
  width: number;
  depth: number;
  dx: number;
  dz: number;
};

// scripts/summer-palace/fetch-data.mjs stores signed decimetres above Kunming Lake.
export function readGrid(buffer: ArrayBuffer) {
  const count = grid.width * grid.depth;
  if (buffer.byteLength !== 2 * count) throw Error("Unexpected Summer Palace terrain extent");
  const data = new DataView(buffer);
  const heights = new Int16Array(count);
  for (let i = 0; i < count; i++) heights[i] = data.getInt16(2 * i, true);
  return heights;
}
