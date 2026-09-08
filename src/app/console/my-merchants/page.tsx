import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, StatCard } from "@/components/ui";
import { saveMetricAction } from "@/lib/actions";
import { SubmitButton } from "@/components/client";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function MyMerchantsPage() {
  await requireRole(["admin", "region", "opc"]);
  const d = db();
  const merchants = d.prepare(`SELECT m.*, c.name county, c.province, i.name industry
    FROM merchants m LEFT JOIN counties c ON c.id=m.county_id LEFT JOIN industries i ON i.code=m.industry_code
    ORDER BY m.id DESC LIMIT 30`).all() as any[];
  const surveys = d.prepare("SELECT * FROM merchant_surveys ORDER BY id DESC").all() as any[];
  const latestSurvey = new Map<string, any>();
  for (const sv of surveys) if (!latestSurvey.has(sv.merchant)) latestSurvey.set(sv.merchant, sv);
  const producedByMerchant = new Map<string, number>();
  for (const row of d.prepare(`SELECT m.name mn, COUNT(a.id) c FROM merchants m JOIN counties c2 ON c2.id=m.county_id LEFT JOIN assets a ON a.county_id=m.county_id GROUP BY m.id`).all() as any[]) producedByMerchant.set(row.mn, row.c);

  return (
    <div>
      <PageHeader title="🏪 我的商家" desc="每个商家一张卡片：档案、产出、效果、透明门户，一眼掌握全部状态。" />
      <div className="grid md:grid-cols-2 gap-4">
        {merchants.map((m) => {
          const sv = latestSurvey.get(m.name);
          const wo = (d.prepare("SELECT COUNT(*) c FROM workorders WHERE order_id IN (SELECT id FROM orders WHERE merchant_id=?)").get(m.id) as any).c;
          return (
            <div key={m.id} className="card p-4">
              <div className="flex items-center justify-between gap-2">
                <b className="text-sm">{m.name}</b>
                <Badge color={m.status === "signed" ? "green" : "amber"}>{m.status === "signed" ? "服务中" : "意向"}</Badge>
              </div>
              <div className="text-xs text-slate-400 mt-0.5">{m.province}·{m.county} · {m.industry || "—"} · 老板：{m.owner_name || "—"}</div>
              {sv && (
                <div className="mt-2 text-[11px] bg-amber-50 rounded p-2 leading-relaxed">
                  <b className="text-amber-700">问卷画像：</b>痛点 {sv.pains || "—"}｜需求 {sv.needs || "—"}｜目标 {sv.goal || "—"}
                </div>
              )}
              <div className="flex gap-3 mt-2 text-xs text-slate-500">
                <span>📦 工单 {wo}</span><span>📎 素材 {producedByMerchant.get(m.name) || 0}</span>
              </div>
              <div className="flex gap-1.5 mt-2.5">
                <Link className="btn-ghost btn-sm" href={`/console/map/${m.county_id}`}>县域档案</Link>
                <Link className="btn-ghost btn-sm" href="/console/studio?step=5">去生成内容</Link>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6">
        <Panel title="⚡ 本周速填（效果回流三格）" desc="选一个交付中工单，填曝光/到店/成交三项即可，其余月度数据在工单详情补全">
          <form action={saveMetricAction} className="grid md:grid-cols-6 gap-2 items-end">
            <div className="md:col-span-2">
              <label className="label">工单</label>
              <select name="wo_id" className="input py-1.5 text-xs">
                {(d.prepare("SELECT id,no,title FROM workorders WHERE status IN ('delivering','sample_approved','batch_done','accepted') LIMIT 30").all() as any[]).map((w) => (
                  <option key={w.id} value={w.id}>{w.no} · {w.title}</option>
                ))}
              </select>
            </div>
            <div><label className="label">月份</label><input name="month" defaultValue={new Date().toISOString().slice(0, 7)} className="input py-1.5 text-xs" /></div>
            <div><label className="label">曝光</label><input name="exposure" type="number" className="input py-1.5 text-xs" /></div>
            <div><label className="label">到店</label><input name="visits" type="number" className="input py-1.5 text-xs" /></div>
            <div><label className="label">成交</label><input name="deals" type="number" className="input py-1.5 text-xs" /></div>
            <input type="hidden" name="inquiries" value="0" />
            <input type="hidden" name="repeat_cnt" value="0" />
            <input type="hidden" name="referral_cnt" value="0" />
            <SubmitButton className="btn-primary btn-sm">速填</SubmitButton>
          </form>
        </Panel>
      </div>
    </div>
  );
}
