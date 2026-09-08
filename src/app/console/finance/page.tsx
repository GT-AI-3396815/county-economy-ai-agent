import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, StatCard, Badge } from "@/components/ui";
import { financeBillAction } from "@/lib/actions";
import { SubmitButton } from "@/components/client";
import { ORDER_STATUS } from "@/lib/types";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function FinancePage({ searchParams }: { searchParams: Promise<any> }) {
  await requireRole(["admin", "finance"]);
  await searchParams;
  const sp: any = await searchParams;
  const d = db();
  const orders = d.prepare(`SELECT o.*, c.name county, m.name merchant, g.name project FROM orders o
    LEFT JOIN counties c ON c.id=o.county_id LEFT JOIN merchants m ON m.id=o.merchant_id LEFT JOIN gov_projects g ON g.id=o.gov_project_id
    ORDER BY o.finance_status, o.id DESC LIMIT 80`).all() as any[];
  const agg = d.prepare(`SELECT COALESCE(SUM(CASE WHEN finance_status='unbilled' THEN amount END),0) unbilled,
    COALESCE(SUM(CASE WHEN finance_status='billed' THEN amount END),0) billed,
    COALESCE(SUM(CASE WHEN finance_status='paid' THEN amount END),0) paid FROM orders`).get() as any;
  const month = sp.month || "2026-07";

  return (
    <div>
      <PageHeader title="总部财务台账" desc="总部财务：订单金额台账 · 开票/回款状态 · 月度对账凭证导出（含水印与导出人审计）">
        <a className="btn-ghost" href={`/api/export/reconciliation?month=${month}`}>导出月度对账凭证 CSV</a>
      </PageHeader>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="未开票金额" value={`¥${((agg.unbilled || 0) / 10000).toFixed(1)} 万`} />
        <StatCard label="已开票" value={`¥${((agg.billed || 0) / 10000).toFixed(1)} 万`} accent="amber" />
        <StatCard label="已回款" value={`¥${((agg.paid || 0) / 10000).toFixed(1)} 万`} accent="emerald" />
        <StatCard label="对账月份" value={month} sub="政企/商家统一台账" accent="violet" />
      </div>

      <Panel title="对账操作" desc="开票 → 回款；考核不合格订单标记退款重做">
        <form className="flex gap-3 items-end mb-4" action="/console/finance">
          <div><label className="label">对账月份</label><input name="month" defaultValue={month} className="input" placeholder="2026-07" /></div>
          <SubmitButton className="btn-ghost">切换</SubmitButton>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">订单</th><th className="th">客户</th><th className="th">县域</th><th className="th">金额</th><th className="th">状态</th><th className="th">对账状态</th><th className="th">操作</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="td"><Link className="text-indigo-600" href={`/console/orders/${o.id}`}>{o.no}</Link></td>
                  <td className="td">{o.merchant || o.project || "—"}</td>
                  <td className="td">{o.county}</td>
                  <td className="td font-medium">¥{Number(o.amount).toLocaleString()}</td>
                  <td className="td"><Badge color={o.status === "done" ? "green" : "blue"}>{ORDER_STATUS[o.status]}</Badge></td>
                  <td className="td"><Badge color={o.finance_status === "paid" ? "green" : o.finance_status === "billed" ? "amber" : "gray"}>{o.finance_status === "paid" ? "已回款" : o.finance_status === "billed" ? "已开票" : "未开票"}</Badge></td>
                  <td className="td">
                    <div className="flex gap-1.5">
                      {o.finance_status === "unbilled" && (
                        <form action={financeBillAction}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="finance_status" value="billed" /><SubmitButton className="btn-ghost btn-sm">开票</SubmitButton></form>
                      )}
                      {o.finance_status === "billed" && (
                        <form action={financeBillAction}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="finance_status" value="paid" /><SubmitButton className="btn-ghost btn-sm">回款</SubmitButton></form>
                      )}
                    </div>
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
