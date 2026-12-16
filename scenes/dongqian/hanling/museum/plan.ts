import type { Point } from "../../config/layout";

// Measured off KKAA's ground-floor drawing. The central walk, between
// x = -9.3 and -3.3, stays open from the village square to the lake.
// https://kkaa.co.jp/img/2022/06/745f9b6c43fb8063f9230d63a18f8fc7.jpg
export const cafe: Point[] = [
  [-27.4, -22.3],
  [-23.4, -22.3],
  [-20, -20.3],
  [-16.6, -20.3],
  [-13.2, -18.4],
  [-9.3, -18.4],
  [-9.3, 11.1],
  [-13.2, 8.9],
  [-20, 8.9],
  [-27.4, 4.9],
];

export const gallery: Point[] = [
  [-3.3, -18.4],
  [4, -18.4],
  [7.4, -16.4],
  [10.8, -16.4],
  [14.2, -14.4],
  [17.6, -14.4],
  [21, -12.4],
  [24.4, -12.4],
  [28, -10.3],
  [28, 20.9],
  [17.6, 20.9],
  [14.2, 18.9],
  [10.8, 18.9],
  [7.4, 16.9],
  [4, 16.9],
  [0.6, 14.8],
  [-3.3, 14.8],
];

// Low folds extend beyond the curtain walls. Keep the full six metre
// passage under the tall part of the two entrance canopies.
export const cafeEaves: Point[] = [
  [-30.1, -23.3],
  [-27.6, -24.6],
  [-20, -24.5],
  [-9.3, -22],
  [-9.3, 17],
  [-13.2, 15.9],
  [-20, 14],
  [-30.1, 9.3],
];
export const galleryEaves: Point[] = [
  [-3.3, -21.6],
  [4, -21.6],
  [30.1, -15.2],
  [30.1, 23.9],
  [17.8, 24.5],
  [8, 22],
  [-3.3, 18.7],
];
