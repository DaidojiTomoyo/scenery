"use client";

import * as guide from "@/scenes/summer-palace/config/waypoints";
import { SummerPalaceMap } from "../summer-palace-map";
import { Tour } from "../tour";
import { scenes, summerPalace } from "./destinations";

const settings = {
  ...guide,
  destination: summerPalace,
  destinations: scenes,
  Map: SummerPalaceMap,
  mapNote: "一期开放万寿山中轴、长廊、石舫与知春亭 · 支持昆明湖泛舟 · 滚轮缩放浏览",
  extraHelp: "从云辉玉宇牌坊向北可拾级登临佛香阁与智慧海；烟雨模式下漫步长廊可遮雨。",
  attribution: "/summer-palace/terrain.txt",
  load: () => import("@/scenes/summer-palace"),
};

export function SummerPalaceTour() {
  return <Tour settings={settings} />;
}
