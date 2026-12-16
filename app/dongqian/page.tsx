import type { Metadata } from "next";
import { DongqianTour } from "@/components/tours/dongqian";

export const metadata: Metadata = {
  title: "东钱湖 · 宁波",
  description: "在宁波东钱湖风景名胜区漫步陶公堤，探访小普陀、日月坡、帆船港与韩岭老街，驾舟穿行湖光山色。",
};

export default function DongqianPage() {
  return <DongqianTour />;
}
