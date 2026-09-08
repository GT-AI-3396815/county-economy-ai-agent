import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, OrderStatusBadge, Badge, Crumbs, StatCard } from "@/components/ui";
import { assessItemAction, createWorkorderAction } from "@/lib/actions";
import { SubmitButton } from "@/components/client";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(["admin", "finance", "region"]);
  const { id } = await params;
  const d = db();
  const o = d.prepare(`SELECT o.*, c.name AS county, c.province, m.name AS merchant, g.name AS project
    FROM orders o LEFT JOIN counties c ON c.id=o.county_id
    LEFT JOIN merchants m ON m.id=o.merchant_id LEFT JOIN gov_projects g ON g.id=o.gov_project_id WHERE o.id=?`).get(Number(id)) as any;
  if (!o) return <div>订单不存在</div>;
  const items = d.prepare("SELECT * FROM order_items WHERE order_id=? ORDER BY month").all(o.id) as any[];
  const wos = d.prepare("SELECT * FROM workorders WHERE order_id=?").all(o.id) as any[];
  const plan = JSON.parse(o.plan_json || "{}");
  const planRows = o.kind === "merchant" ? [
    ["数字人口播视频", `${plan.videoYear || 365} 条/年`], ["海报", `${plan.posterYear || 48} 组/年`],
    ["图文", `${plan.articleYear || 96} 篇/年`], ["活动全案", `${plan.campaignYear || 12} 场/年`], ["话术库", `${plan.scriptSet || 4} 套/年`],
  ] : [["一县一品赛道", plan.track || "—"], ["交付内容", "品牌/内容/活动/渠道 成套物料包"]];

  const byMonth: Record<number, any[]> = {};
  for (const it of items) (byMonth[it.month] ||= []).push(it);
  const planned = items.reduce((a, b) => a + b.planned_qty, 0);
  const doneQty = items.reduce((a, b) => a + b.done_qty, 0);
  const acceptedQty = items.reduce((a, b) => a + b.accepted_qty, 0);

  return (
    <div>
      <Crumbs items={[{ href: "/console/orders", label: "订单台账" }, { label: o.no }]} />
      <PageHeader title={`订单 ${o.no}`} desc={`${o.kind === "gov" ? "政企订单（独立交付看板）" : "商家订单"} · 套餐：${o.plan_name}`}>
        <a className="btn-ghost" href={`/api/export/reconciliation?orderId=${o.id}`}>导出对账凭证 CSV</a>
        <Link className="btn-primary" href={`/console/workorders`}>去工单中台交付</Link>
      </PageHeader>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="订单金额" value={`¥${Number(o.amount).toLocaleString()}`} sub={`${o.months} 个月服务期`} />
        <StatCard label="客户" value={o.merchant || o.project || "—"} sub={`${o.province}·${o.county}`} accent="emerald" />
        <StatCard label="状态" value={<OrderStatusBadge status={o.status} />} sub={`对账：${o.finance_status}`} accent="amber" />
        <StatCard label="关联工单" value={wos.length} accent="violet" />
      </div>

      <Panel title="年度套餐构成" desc="验收驱动生产：样片未验收禁止批量生产">
        <div className="grid md:grid-cols-5 gap-3">
          {planRows.map(([k, v]) => (
            <div key={k} className="bg-slate-50 rounded-lg p-3">
              <div className="text-xs text-slate-500">{k}</div>
              <div className="text-sm font-semibold mt-1">{v}</div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="套餐使用进度（商家透明看板口径）" desc="商家可在交付门户查看同样数据——把 /portal/订单号 链接发给商家即可">
        <div className="grid md:grid-cols-3 gap-3">
          {[["已排产", planned, "bg-slate-400"], ["已产出", doneQty, "bg-indigo-500"], ["已验收", acceptedQty, "bg-emerald-500"]].map(([label, v, color]) => (
            <div key={String(label)} className="bg-slate-50 rounded-lg p-3">
              <div className="text-xs text-slate-500">{String(label)} <b className="text-slate-800">{Number(v)}</b> 件</div>
              <div className="h-2 bg-white rounded-full mt-2 overflow-hidden border border-slate-100">
                <div className={`h-full ${String(color)} rounded-full`} style={{ width: `${planned ? (Number(v) / planned) * 100 : 0}%` }} />
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="月度交付拆分与质量考核" desc="每项物料按月排产；考核 60 分合格，未达标返工重做（验收驱动生产）">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">月份</th><th className="th">物料</th><th className="th">计划</th><th className="th">已产</th><th className="th">已验收</th><th className="th">考核评分</th><th className="th">操作</th></tr></thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id}>
                  <td className="td">{it.month} 月</td>
                  <td className="td">{it.material}</td>
                  <td className="td">{it.planned_qty}</td>
                  <td className="td">{it.done_qty}</td>
                  <td className="td">{it.accepted_qty}</td>
                  <td className="td">
                    <form action={assessItemAction} className="flex gap-1.5 items-center">
                      <input type="hidden" name="item_id" value={it.id} />
                      <input type="hidden" name="done_qty" value={it.planned_qty} />
                      <input name="score" type="number" min={0} max={100} defaultValue={it.accepted_qty >= it.planned_qty && it.planned_qty > 0 ? 85 : ""} className="input w-20 py-1" placeholder="0-100" />
                      <SubmitButton className="btn-ghost btn-sm" pendingText="…">考核</SubmitButton>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="为本订单开交付工单" desc="普通链路：采集→诊断→生成→验收→交付">
        <form action={createWorkorderAction} className="flex flex-wrap gap-3 items-end">
          <input type="hidden" name="kind" value={o.kind} />
          <input type="hidden" name="order_id" value={o.id} />
          <input type="hidden" name="county_id" value={o.county_id} />
          <input type="hidden" name="industry_code" value={o.industry_code || ""} />
          <input type="hidden" name="gov_project_id" value={o.gov_project_id || ""} />
          <div className="flex-1 min-w-[240px]">
            <label className="label">工单标题</label>
            <input name="title" className="input" defaultValue={`${o.merchant || o.project || o.county} 全年内容交付`} />
          </div>
          <SubmitButton>创建工单</SubmitButton>
        </form>
        {wos.length > 0 && (
          <div className="mt-3 space-y-1.5">
            {wos.map((w: any) => (
              <Link key={w.id} href={`/console/workorders/${w.id}`} className="text-sm text-indigo-600 hover:underline">{w.no} · {w.title} <Badge color="blue">{w.status}</Badge></Link>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
