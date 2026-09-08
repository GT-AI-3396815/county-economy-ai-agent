import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "全国县域经济AI智能体系统",
  description: "5位AI员工 + 10大发售系统 + 36个行业智能体 + 1836县域经济点位，让县域生意被看见、被信任、被成交。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
