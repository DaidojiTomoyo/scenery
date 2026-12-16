"use client";

import * as guide from "@/scenes/dongqian/config/waypoints";
import { DongqianMap } from "../dongqian-map";
import { Tour } from "../tour";
import { dongqian, scenes } from "./destinations";

const settings = {
  ...guide,
  destination: dongqian,
  destinations: scenes,
  Map: DongqianMap,
  mapNote: "滚轮缩放、拖动浏览 · 放大后显示脚下步道 · 部分布局为估算",
  extraHelp: "沿南岸绿道可以从日月坡走到韩岭码头和老街。选「韩岭美术馆」，直走穿过中廊就能到湖边。",
  attribution: "/dongqian/terrain.txt",
  load: () => import("@/scenes/dongqian"),
};

export function DongqianTour() {
  return <Tour settings={settings} />;
}
