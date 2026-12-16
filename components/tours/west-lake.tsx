"use client";

import * as guide from "@/scenes/west-lake/config/waypoints";
import { LakeMap } from "../lake-map";
import { Tour } from "../tour";
import { dongqian, westLake } from "./destinations";

const settings = {
  ...guide,
  destination: westLake,
  other: dongqian,
  Map: LakeMap,
  mapNote: "点选地标直达 · 环湖步道约 10.6 公里 · 模拟布局",
  extraHelp: "从宝石山选择泛舟会转到山脚水域。",
  attribution: "/lake/terrain.txt",
  load: () => import("@/scenes/west-lake"),
};

export function WestLakeTour() {
  return <Tour settings={settings} />;
}
