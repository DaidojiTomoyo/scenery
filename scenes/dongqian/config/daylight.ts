import survey from "@/public/dongqian/paths.json";

const { sin, cos, PI } = Math;
const rad = PI / 180;
const [longitude, latitude] = survey.origin;

// A fixed early-summer day, not the clock on the visitor's device.
// NOAA fractional-year approximation, China standard time (UTC+8).
// https://gml.noaa.gov/grad/solcalc/solareqns.PDF
export function sunDirection(hour: number): [number, number, number] {
  const g = ((2 * PI) / 365) * (172 - 1 + (hour - 12) / 24);
  const equation =
    229.18 *
    (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g) - 0.014615 * cos(2 * g) - 0.040849 * sin(2 * g));
  const dec =
    0.006918 -
    0.399912 * cos(g) +
    0.070257 * sin(g) -
    0.006758 * cos(2 * g) +
    0.000907 * sin(2 * g) -
    0.002697 * cos(3 * g) +
    0.00148 * sin(3 * g);
  const angle = ((hour - 12) * 15 + longitude - 120 + equation / 4) * rad;
  const lat = latitude * rad;
  // Local axes are east, up and south.
  return [
    -cos(dec) * sin(angle),
    sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(angle),
    sin(lat) * cos(dec) * cos(angle) - cos(lat) * sin(dec),
  ];
}

export const daylight = [
  sunDirection(6),
  sunDirection(11.75),
  sunDirection(18),
  undefined, // The moon has its own light direction.
  sunDirection(10),
];
