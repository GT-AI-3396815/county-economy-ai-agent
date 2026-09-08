import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, StatCard, OrderStatusBadge, Badge, Crumbs } from "@/components/ui";
import { createOrderAction, signOrderAction, orderStatusAction } from "@/lib/actions";
import { SubmitButton } from "@/components/client";
import { MATERIAL_TYPES, PLANS } from "@/lib/types";
import Link from "next/link";
import { allCounties } from "@/lib/lookups";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const user = await requireRole(["admin", "finance", "region"]);
  const d = db();
  const orders = d.prepare(`
    SELECT o.*, c.name AS county, c.province, m.name AS merchant, g.name AS project
    FROM orders o LEFT JOIN counties c ON c.id=o.county_id
    LEFT JOIN merchants m ON m.id=o.merchant_id LEFT JOIN gov_projects g ON g.id=o.gov_project_id
    ${user.role === "region" ? "" : ""} ORDER BY o.id DESC LIMIT 60`).all() as any[];
  const agg = d.prepare("SELECT COUNT(*) c, COALESCE(SUM(amount),0) amt FROM orders").get() as any;
  const delivering = d.prepare("SELECT COUNT(*) c FROM orders WHERE status='delivering'").get() as any;
  const merchants = d.prepare("SELECT m.id, m.name, c.name county FROM merchants m LEFT JOIN counties c ON c.id=m.county_id WHERE m.status='signed'").all() as any[];
  const counties = allCounties();
  const govProjects = d.prepare("SELECT id, name FROM gov_projects").all() as any[];
  const industries = d.prepare("SELECT code, name FROM industries").all() as any[];

  return (
    <div>
      <PageHeader title="④ 订单与交付管理引擎" desc="商家/政企订单独立台账 · 年度套餐按月自动拆分交付物 · 考核不合格返工 · 政府订单独立交付看板" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="订单总数" value={agg.c} sub={`总金额 ¥${(agg.amt / 10000).toFixed(1)} 万`} />
        <StatCard label="交付中" value={delivering.c} accent="emerald" />
        <StatCard label="商家订单" value={(d.prepare("SELECT COUNT(*) c FROM orders WHERE kind='merchant'").get() as any).c} accent="amber" />
        <StatCard label="政企订单" value={(d.prepare("SELECT COUNT(*) c FROM orders WHERE kind='gov'").get() as any).c} accent="violet" />
      </div>

      <Panel title="新建订单" desc="套餐按月自动拆分为 12 个月的交付物料计划">
        <form action={createOrderAction} className="grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
          <div>
            <label className="label">类型</label>
            <select name="kind" className="input" defaultValue="merchant">
              <option value="merchant">商家订单</option>
              <option value="gov">政企订单</option>
            </select>
          </div>
          <div>
            <label className="label">签约商家</label>
            <select name="merchant_id" className="input">
              <option value="">— 政企时留空 —</option>
              {merchants.map((m: any) => <option key={m.id} value={m.id}>{m.name}（{m.county}）</option>)}
            </select>
          </div>
          <div>
            <label className="label">政企项目</label>
            <select name="gov_project_id" className="input">
              <option value="">— 商家时留空 —</option>
              {govProjects.map((g: any) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">县域</label>
            <select name="county_id" className="input">
              {counties.map((c: any) => <option key={c.id} value={c.id}>{c.province}·{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">套餐</label>
            <select name="plan_name" className="input">
              {PLANS.map((p) => <option value={p.n}>{p.n}（¥{p.a.toLocaleString()}）</option>)}
            </select>
          </div>
          <SubmitButton>创建订单（待签约）</SubmitButton>
        </form>
      </Panel>

      <Panel title="订单台账" desc="点击订单号进入交付看板：月度物料拆分、验收、考核、对账">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">订单号</th><th className="th">类型</th><th className="th">客户</th><th className="th">县域</th><th className="th">套餐</th><th className="th">金额</th><th className="th">状态</th><th className="th">对账</th><th className="th">操作</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="td"><Link className="text-indigo-600 font-medium hover:underline" href={`/console/orders/${o.id}`}>{o.no}</Link></td>
                  <td className="td">{o.kind === "gov" ? <Badge color="violet">政企</Badge> : <Badge color="blue">商家</Badge>}</td>
                  <td className="td">{o.merchant || o.project || "—"}</td>
                  <td className="td">{o.province}·{o.county}</td>
                  <td className="td">{o.plan_name}</td>
                  <td className="td font-medium">¥{Number(o.amount).toLocaleString()}</td>
                  <td className="td"><OrderStatusBadge status={o.status} /></td>
                  <td className="td"><Badge color={o.finance_status === "paid" ? "green" : o.finance_status === "billed" ? "amber" : "gray"}>{o.finance_status === "paid" ? "已回款" : o.finance_status === "billed" ? "已开票" : "未开票"}</Badge></td>
                  <td className="td">
                    {o.status === "draft" ? (
                      <form action={signOrderAction}><input type="hidden" name="id" value={o.id} /><SubmitButton className="btn-ghost btn-sm">签约</SubmitButton></form>
                    ) : o.status === "delivering" ? (
                      <form action={orderStatusAction} className="inline"><input type="hidden" name="id" value={o.id} /><input type="hidden" name="status" value="done" /><SubmitButton className="btn-ghost btn-sm">完结</SubmitButton></form>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
