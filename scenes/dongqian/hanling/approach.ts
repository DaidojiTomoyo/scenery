// All outdoor paths are in world metres. Only the building outlines, planting
// and central passage are in the rotated ground-floor plan of the museum.
import survey from "@/public/dongqian/paths.json";
import { frame, villageAngle, villageLocal, villageWorld, type Point } from "../config/layout";
import { along, distance2, insideRing, level, offset, perimeter, segment, ways } from "../config/survey";
import { path, routeSections, onRoute } from "../config/routes";
import { pathWidth } from "../config/harbour";
import { cafe, gallery, cafeEaves, galleryEaves } from "./museum/plan";
import { quay } from "./layout";

export const museumCenter = survey.nodes[13707977761] as Point;
export const museum = frame(museumCenter, villageAngle);
export const museumWalls = [cafe, gallery].map((ring) => ring.map(([x, z]) => museum.world(x, z)));
const walls = [cafeEaves, galleryEaves].map(perimeter);
export const museumCourt: Point[] = [
  [-33, -28],
  [20, -31.5],
  [34, -24],
  [34, 28.35],
  [1, 37],
  [-12, 40],
  [-18, 39],
  [-21, 35],
  [-26, 31],
  [-33, 27],
];
const court = perimeter(museumCourt);
export const pines: Point[] = [
  [-18.4, 16.8],
  [5.7, 23.8],
  [-29.5, 19],
  [23.9, 26.5],
];
export const bollards: Point[] = [
  [-9, 34],
  [-3, 34],
  [-9, 26],
  [-3, 26],
  [-9, -23],
  [-3, -23],
];
export const galleryView = museum.world(-6.3, 51.8);
export const belvedere = museum.world(-6.3, -27);
export const museumLaunch = museum.world(-6.3, -65);
export function inMuseumGrounds(x: number, z: number) {
  const [u, v] = museum.local(x, z);
  if (Math.abs(u) > 34 || v < -32 || v > 44 || !insideRing(court, u, v)) return false;
  if (court.some((s) => distance2(s, u, v) < 0.42 ** 2) || walls.some((r) => insideRing(r, u, v, 0.47)))
    return false;
  if (Math.abs(u + 17) < 4.15 && Math.abs(v - 23.8) < 0.7) return false;
  if (bollards.some(([a, b]) => (u - a) ** 2 + (v - b) ** 2 < 0.38 ** 2)) return false;
  return !pines.some(([a, b]) => (a - u) ** 2 + (b - v) ** 2 < 0.83 ** 2);
}

export const greenway = ways[1198164020];
export const ringRoad = [...ways[1198164024].slice(4), ...ways[56405580].slice(1)];
export const wharf = ways[974951057],
  jetty = ways[974950582];
const piers = [wharf, jetty].map(perimeter);
export const wharfView = offset(wharf[3], wharf[55], 0.54);
const berth = survey.nodes[12582618650] as Point;
export const boarding: Point = [berth[0] + 0.47, berth[1] + 0.92];
export const ferryLaunch: Point = [-519, 3166];
const ferry = segment([-499.24, 3161.57], [-490.3, 3179.46]);
const landing = (i: number) => offset(wharf[i], wharf[(i + 1) % wharf.length], 0.5);
export const pierLinks = [
  [greenway[37], landing(57), offset(wharf[1], wharf[56], 0.5)],
  [greenway[39], landing(10), [-477, 3209.9] as Point],
  [greenway[36], landing(43), [-511, 3231.4] as Point],
  [ways[1198164024][6], ...ways[974950583], [-336.24, 3064.93] as Point],
];
export const cyclePath = path(greenway, pathWidth, "road");
export const quayLinks = pierLinks.map((line, i) => path(line, i === 3 ? 2.3 : 2.48));
export const streetDeck = path(ringRoad, 15.8);
export const roadWidth = 8.2;
export const crossings = [ways[985839347], ways[985839350]];
// Use the same tapered offsets for the rendered parapets and navigation.
export const parapets = crossings.map(([a, b], i) => {
  const { ux, uz, length } = segment(a, b);
  const edge = ([x, z]: Point, r: number): Point => [x + uz * r, z - ux * r];
  const from = i === 0 ? offset(a, b, 1.75 / length) : a;
  const to = i === 0 ? offset(b, a, 1.75 / length) : b;
  return segment(edge(from, i === 0 ? 1.15 : -2.82), edge(to, i === 0 ? 0.65 : -2.55));
});
// Join the two mapped footbridges to the river walks. The east bank is
// set back from the road, the west bank already meets the bridge deck.
export const riverside = [villageWorld(16, 3), ways[985839347][0], ways[985839349][1]];
export const sidewalks = [path(riverside, 3.6), path(ways[985839345], 1.75), path(ways[985839346], 2.4)];
export const approachPaths = [cyclePath, ...quayLinks, streetDeck, ...sidewalks];
export const approachSections = routeSections(approachPaths);
const incline = segment(ringRoad[2], ringRoad[3]);
export const squareLevel = quay + 0.04;
export function approachLevel(x: number, z: number) {
  return level + ((squareLevel - level) * along(incline, x, z)) / incline.length;
}

export function nearApproach(x: number, z: number, margin: number) {
  return onRoute(x, z, margin, approachSections);
}
export function onApproach(x: number, z: number) {
  if (x < -1220 || x > -130 || z < 2800 || z > 3500) return false;
  if (x > -240 && parapets.some((s) => distance2(s, x, z) < 0.36 ** 2)) return false;
  if (x > -300 && inMuseumGrounds(x, z)) return true;
  if (
    x > -525 &&
    x < -330 &&
    piers.some((r) => insideRing(r, x, z) && r.every((s) => distance2(s, x, z) > 0.45 ** 2))
  )
    return true;
  if (!nearApproach(x, z, -0.4)) return false;
  // Do not walk off the unfinished end of the highway or into the first shop.
  const [u, v] = villageLocal(x, z);
  if (u > 103 || (u < -73 && u > -87 && v > 16.2)) return false;
  return true;
}

export function blockedAtHanling(x: number, z: number) {
  if (x < -540 || x > -130 || z < 2800 || z > 3250) return false;
  return (
    piers.some((r) => insideRing(r, x, z, 7)) || distance2(ferry, x, z) < 8 ** 2 || nearApproach(x, z, 7)
  );
}
