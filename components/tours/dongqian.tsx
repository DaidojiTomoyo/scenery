"use client";

import * as guide from "@/scenes/dongqian/config/waypoints";
import { DongqianMap } from "../dongqian-map";
import { Tour } from "../tour";
import { dongqian, westLake } from "./destinations";

const settings = {
  ...guide,
  destination: dongqian,
  other: westLake,
  Map: DongqianMap,
  mapNote: "选点直达 · 点「附近步道」查看脚下路线 · 部分布局为估算",
  extraHelp: "沿南岸绿道可以从日月坡走到韩岭码头和老街。选「韩岭美术馆」，直走穿过中廊就能到湖边。",
  attribution: "/dongqian/terrain.txt",
  load: () => import("@/scenes/dongqian"),
};

export function DongqianTour() {
  return <Tour settings={settings} />;
}
