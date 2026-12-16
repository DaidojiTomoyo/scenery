import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "西湖漫游 · 杭州",
  description: "在西湖的三维风景中自由行走，穿过柳荫、石桥与荷塘，远望雷峰塔。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
