import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// 商家交付透明门户：凭订单号查看套餐使用进度与交付记录（无需登录）
export default async function PortalPage({ params }: { params: Promise<{ no: string }> }) {
  const { no } = await params;
  const d = db();
  const o = d.prepare(`SELECT o.*, c.name county, c.province, m.name merchant, g.name project
    FROM orders o LEFT JOIN counties c ON c.id=o.county_id
    LEFT JOIN merchants m ON m.id=o.merchant_id LEFT JOIN gov_projects g ON g.id=o.gov_project_id
    WHERE o.no=?`).get(no) as any;
  if (!o) return <div className="min-h-screen flex items-center justify-center text-slate-500">订单不存在，请核对链接中的订单号。</div>;
  const items = d.prepare("SELECT * FROM order_items WHERE order_id=? ORDER BY month").all(o.id) as any[];
  const wos = d.prepare("SELECT no,title,status FROM workorders WHERE order_id=? ORDER BY id").all(o.id) as any[];
  const planned = items.reduce((a, b) => a + b.planned_qty, 0);
  const done = items.reduce((a, b) => a + b.done_qty, 0);
  const accepted = items.reduce((a, b) => a + b.accepted_qty, 0);
  const statusMap: Record<string, string> = { draft: "待签约", signed: "已签约", delivering: "交付中", suspended: "暂停", done: "已完成", terminated: "已终止" };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-3xl mx-auto p-6">
        <div className="rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white p-7 mb-5">
          <div className="text-xs opacity-80 mb-1">全国县域经济AI智能体系统 · 商家交付透明门户</div>
          <h1 className="text-xl font-bold">订单 {o.no} 交付看板</h1>
          <div className="text-sm opacity-90 mt-1">{o.merchant || o.project} · {o.province}{o.county} · 套餐：{o.plan_name}</div>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="card p-4 text-center"><div className="text-xs text-slate-500">年度物料计划</div><div className="text-2xl font-bold">{planned}</div><div className="text-xs text-slate-400">件</div></div>
          <div className="card p-4 text-center"><div className="text-xs text-slate-500">已产出</div><div className="text-2xl font-bold text-indigo-600">{done}</div><div className="text-xs text-slate-400">{planned ? Math.round((done / planned) * 100) : 0}%</div></div>
          <div className="card p-4 text-center"><div className="text-xs text-slate-500">已验收</div><div className="text-2xl font-bold text-emerald-600">{accepted}</div><div className="text-xs text-slate-400">{planned ? Math.round((accepted / planned) * 100) : 0}%</div></div>
        </div>

        <div className="card p-5 mb-5">
          <h2 className="font-semibold mb-2">套餐使用进度（月度）</h2>
          <div className="space-y-2">
            {items.slice(0, 12).map((it) => (
              <div key={it.id} className="flex items-center gap-3 text-xs">
                <span className="w-12 text-slate-500">{it.month} 月</span>
                <span className="w-28 truncate">{it.material}</span>
                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${it.planned_qty ? (it.done_qty / it.planned_qty) * 100 : 0}%` }} />
                </div>
                <span className="w-14 text-right text-slate-500">{it.done_qty}/{it.planned_qty}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5 mb-5">
          <h2 className="font-semibold mb-2">交付工单</h2>
          {wos.length === 0 ? <p className="text-sm text-slate-400">工单创建后此处显示进度。</p> : (
            <div className="space-y-1.5 text-sm">
              {wos.map((w) => (
                <div key={w.no} className="flex justify-between border-b border-slate-50 py-1.5">
                  <span>{w.no} · {w.title}</span>
                  <span className={w.status === "delivered" ? "text-emerald-600 font-medium" : "text-amber-600"}>{statusMap[w.status] || w.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="text-center text-xs text-slate-400 leading-relaxed">
          🛡 本页面由系统自动生成，数据每 5 分钟同步 · 质量承诺：样片未验收不批量生产<br />
          咨询与售后请联系您的县域运营 / OPC 创作者
        </div>
      </div>
    </div>
  );
}
