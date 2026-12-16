import type { Metadata } from "next";
import { WestLakeTour } from "@/components/tours/west-lake";

export const metadata: Metadata = {
  title: "西湖 · 杭州",
  description: "在杭州西湖的三维风景中自由行走与泛舟，穿过苏堤、曲院风荷、平湖秋月与宝石山脊。",
};

export default function WestLakePage() {
  return <WestLakeTour />;
}
