"use client";

import * as guide from "@/scenes/west-lake/config/waypoints";
import { LakeMap } from "../lake-map";
import { Tour } from "../tour";
import { scenes, westLake } from "./destinations";

const settings = {
  ...guide,
  destination: westLake,
  destinations: scenes,
  Map: LakeMap,
  mapNote: "滚轮缩放、拖动浏览 · 点选标注或列表直达 · 环湖步道约 10.6 公里",
  extraHelp: "从宝石山选择泛舟会转到山脚水域。",
  attribution: "/lake/terrain.txt",
  load: () => import("@/scenes/west-lake"),
};

export function WestLakeTour() {
  return <Tour settings={settings} />;
}
