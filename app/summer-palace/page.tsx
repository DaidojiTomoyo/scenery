import type { Metadata } from "next";
import { SummerPalaceTour } from "@/components/tours/summer-palace";

export const metadata: Metadata = {
  title: "颐和园 · 北京",
  description: "在北京颐和园三维漫游，漫步知春亭与七百米彩画长廊，登临万寿山佛香阁俯瞰昆明湖与西山塔影。",
};

export default function SummerPalacePage() {
  return <SummerPalaceTour />;
}
