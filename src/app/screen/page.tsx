import { db } from "@/lib/db";
import { ensureSeed } from "@/lib/seed";
import { ensureSeedExtras } from "@/lib/seed-extras";
import ChinaMap, { type MapPoint } from "@/components/ChinaMap";
import chinaMap from "@/lib/data/china-map.json";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function ScreenPage() {
  ensureSeed();
  ensureSeedExtras();
  const d = db();
  const c = (s: string) => (d.prepare(s).get() as any).c;
  const govCounties = new Set((d.prepare("SELECT DISTINCT county_id FROM gov_projects").all() as any[]).map((r) => r.county_id));
  const points: MapPoint[] = (d.prepare("SELECT id,name,real_x,real_y,province,order_count,econ_grade FROM counties WHERE real_x > 0").all() as any[]).map((x: any) => ({
    id: x.id, name: x.name, x: x.real_x, y: x.real_y, p: 0,
    h: govCounties.has(x.id) ? 3 : x.order_count > 0 ? 2 : x.econ_grade === "A" || x.econ_grade === "B" ? 1 : 0,
  }));
  const meta = Object.fromEntries((d.prepare("SELECT key,value FROM meta").all() as any[]).map((r) => [r.key, r.value]));
  const stats = [
    ["1836", "县域点位全量建档"], [String(c("SELECT COUNT(*) c FROM counties WHERE econ_grade IN ('A','B')")), "重点县域（A/B 档）"],
    [String(c("SELECT COUNT(*) c FROM merchants")), "在库商家"], [String(c("SELECT COUNT(*) c FROM gov_projects")), "政企项目"],
    [`¥${((d.prepare("SELECT COALESCE(SUM(amount),0) a FROM orders").get() as any).a / 10000).toFixed(0)}万`, "订单总额"], [String(c("SELECT COUNT(*) c FROM workorders WHERE status='delivered'")), "已交付工单"],
  ];
  return (
    <div className="min-h-screen text-slate-100" style={{ background: "#060c1c" }}>
      <div className="px-6 py-4 flex items-center justify-between border-b border-slate-800">
        <div className="font-bold text-lg">全国县域经济AI智能体系统 <span className="text-indigo-400">· 指挥大屏</span></div>
        <div className="text-xs text-slate-400">数据版本 {meta.data_version} · {meta.data_updated_at} · <Link className="text-indigo-400 hover:underline" href="/console">进入控制台</Link></div>
      </div>
      <div className="grid grid-cols-3 md:grid-cols-6 gap-3 px-6 py-4">
        {stats.map(([v, k]) => (
          <div key={k} className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-center">
            <div className="text-2xl font-bold text-indigo-300">{v}</div>
            <div className="text-[11px] text-slate-400 mt-1">{k}</div>
          </div>
        ))}
      </div>
      <div className="px-6 pb-6 grid xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 rounded-xl overflow-hidden border border-slate-800">
          <ChinaMap provinces={(chinaMap as any).provinces} points={points} />
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="font-semibold mb-3 text-sm">🔥 交付动态（最新工单）</div>
          <div className="space-y-2">
            {(d.prepare("SELECT w.no,w.title,w.status,c.name county FROM workorders w LEFT JOIN counties c ON c.id=w.county_id ORDER BY w.updated_at DESC LIMIT 8").all() as any[]).map((w) => (
              <div key={w.no} className="flex items-center justify-between text-xs border-b border-slate-800 pb-1.5">
                <span className="truncate">{w.county} · {w.title}</span>
                <span className={w.status === "delivered" ? "text-emerald-400" : "text-amber-400"}>{w.status}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 text-[11px] text-slate-500 leading-relaxed">🛡 5位AI员工 · 10大发售系统 · 36个行业<br />样片未验收禁止批量生产 · 全物料 AI 数字水印</div>
        </div>
      </div>
    </div>
  );
}
