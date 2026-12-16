import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "景录 · 三维山水漫游",
    template: "%s · 景录",
  },
  description: "可步行、泛舟的实景三维山水图录，收录杭州西湖、宁波东钱湖等江南湖山胜境。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
