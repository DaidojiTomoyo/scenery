import survey from "@/public/summer-palace/paths.json";

const { sin, cos, PI } = Math;
const rad = PI / 180;
const [longitude, latitude] = survey.origin;

// NOAA fractional-year solar direction for Beijing (UTC+8, early summer).
// Local world axes: +X east, +Y up, +Z south.
export function sunDirection(hour: number): [number, number, number] {
  const g = ((2 * PI) / 365) * (166 - 1 + (hour - 12) / 24);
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
  return [
    -cos(dec) * sin(angle),
    sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(angle),
    sin(lat) * cos(dec) * cos(angle) - cos(lat) * sin(dec),
  ];
}

export const daylight = [
  sunDirection(6.15), // 清晨：柔和低斜晨光映照佛香阁与西山
  sunDirection(11.8), // 晴昼
  sunDirection(18.5), // 黄昏：西斜金光洒向佛香阁与昆明湖面
  undefined, // 月夜
  sunDirection(10.0), // 烟雨
] as const;
