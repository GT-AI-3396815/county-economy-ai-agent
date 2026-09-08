import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, StatCard } from "@/components/ui";
import { SurveyPanel } from "@/components/SurveyPanel";
import { OpcAgentPanel } from "@/components/OpcAgentPanel";
import { Step4Report } from "@/components/Step4Report";
import { allCounties } from "@/lib/lookups";
import Link from "next/link";

export const dynamic = "force-dynamic";

const STEPS = ["选择县域", "选择行业", "商家档案", "分析报告", "AI员工执行", "进度与效果"];

export default async function StudioPage({ searchParams }: { searchParams: Promise<any> }) {
  await requireRole(["admin", "region", "opc", "finance"]);
  const sp: any = await searchParams;
  const step = Math.min(6, Math.max(1, Number(sp.step || 1)));
  const d = db();
  const county = sp.county ? (d.prepare("SELECT * FROM counties WHERE name LIKE ? LIMIT 1").get(`%${sp.county}%`) as any) : null;
  const industry = sp.industry ? (d.prepare("SELECT * FROM industries WHERE code=?").get(sp.industry) as any) : null;
  const merchant = sp.merchant || "";
  const latestSurvey = merchant ? (d.prepare("SELECT * FROM merchant_surveys WHERE merchant=? ORDER BY id DESC LIMIT 1").get(merchant) as any) : null;
  const countyId = county?.id || 0;
  const link = (s: number, extra = "") => `/console/studio?step=${s}&county=${encodeURIComponent(sp.county || "")}&industry=${encodeURIComponent(sp.industry || "")}&merchant=${encodeURIComponent(merchant)}${extra}`;

  const woStats = countyId ? (d.prepare(`SELECT status, COUNT(*) c FROM workorders WHERE county_id=? GROUP BY status`).all(countyId) as any[]) : [];
  const metrics = countyId ? (d.prepare(`SELECT m.month, m.exposure, m.inquiries, m.visits, m.deals, m.repeat_cnt, m.referral_cnt FROM wo_metrics m JOIN workorders w ON w.id=m.wo_id WHERE w.county_id=? ORDER BY m.month DESC LIMIT 6`).all(countyId) as any[]) : [];
  const totalPlanned = countyId ? (d.prepare(`SELECT COALESCE(SUM(i.planned_qty),0) v FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.county_id=?`).get(countyId) as any).v : 0;
  const totalDone = countyId ? (d.prepare(`SELECT COALESCE(SUM(i.done_qty),0) v FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.county_id=?`).get(countyId) as any).v : 0;

  return (
    <div>
      <PageHeader title="🧭 商家工作台" desc="六步闭环：选县域 → 选行业 → 建档案 → 出报告 → AI员工执行 → 看进度效果。所有环节围绕同一家商家，数据自动流转。" />

      {/* 步骤导航 */}
      <div className="flex gap-1 mb-6">
        {STEPS.map((s, i) => {
          const n = i + 1;
          const done = n < step;
          const cur = n === step;
          return (
            <Link key={s} href={link(n)} className={`flex-1 rounded-lg px-2 py-2.5 text-center text-xs transition-all ${cur ? "bg-emerald-600 text-white font-semibold shadow" : done ? "bg-emerald-50 text-emerald-700" : "bg-white border border-slate-200 text-slate-400"}`}>
              <div className="text-[10px] opacity-75">STEP {n}</div>
              <div className="mt-0.5">{done ? "✓ " : ""}{s}</div>
            </Link>
          );
        })}
      </div>

      {step === 1 && (
        <Panel title="STEP 1 · 选择县域" desc="1836 个县域全量可选，输入县名即可（后续报告与方案将基于该县真实档案）">
          <form action="/console/studio" className="flex flex-wrap gap-3 items-end">
            <input type="hidden" name="step" value="2" />
            <div className="flex-1 min-w-[240px]">
              <label className="label">县域名称</label>
              <input name="county" defaultValue={sp.county || ""} className="input" placeholder="如：曹县 / 喀左县 / 安溪县" required />
            </div>
            <button className="btn-primary">下一步：选择行业 →</button>
          </form>
        </Panel>
      )}

      {step === 2 && (
        <Panel title="STEP 2 · 选择行业" desc={`当前县域：${sp.county} · 36 个行业智能体，选与商家最匹配的`}>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
            {d.prepare("SELECT code,name FROM industries ORDER BY id").all().map((i: any) => (
              <Link key={i.code} href={`/console/studio?step=3&county=${encodeURIComponent(sp.county || "")}&industry=${i.code}&merchant=${encodeURIComponent(merchant)}`} className={`border rounded-lg p-2.5 text-center text-xs hover:border-emerald-500 hover:bg-emerald-50 transition-colors ${sp.industry === i.code ? "border-emerald-500 bg-emerald-50 font-semibold" : "border-slate-200"}`}>
                {i.name}
              </Link>
            ))}
          </div>
          {sp.industry && <div className="mt-3"><Link className="btn-primary" href={link(3)}>已选行业，下一步：商家档案 →</Link></div>}
        </Panel>
      )}

      {step === 3 && (
        <>
          <Panel title="STEP 3 · 商家档案（调查问卷）" desc="逐项填写入库存档；痛点/需求将直接驱动 5位AI员工定制生成">
            <SurveyPanel />
          </Panel>
          <div className="flex gap-2 mb-6">
            <Link className="btn-ghost" href={link(4)}>档案已填，下一步：分析报告 →</Link>
          </div>
        </>
      )}

      {step === 4 && (
        <Panel title="STEP 4 · 分析报告" desc="基于县域档案 + 行业知识库 + 商家画像的经营诊断">
          <Step4Report code={sp.industry || "canyin"} county={sp.county || county?.name || ""} merchant={merchant} />
          <div className="flex gap-2 mt-4">
            <Link className="btn-primary" href={link(5)}>报告已读，下一步：AI员工执行 →</Link>
          </div>
        </Panel>
      )}

      {step === 5 && (
        <OpcAgentPanel survey={latestSurvey ? { id: latestSurvey.id, merchant: latestSurvey.merchant, county: latestSurvey.county_name, industry: latestSurvey.industry, pains: latestSurvey.pains, needs: latestSurvey.needs, goal: latestSurvey.goal } : null} />
      )}

      {step === 6 && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
            <StatCard label="物料计划" value={totalPlanned} sub="件（年度套餐拆分）" />
            <StatCard label="已产出" value={totalDone} sub={`完成率 ${totalPlanned ? Math.round((totalDone / totalPlanned) * 100) : 0}%`} accent="emerald" />
            <StatCard label="工单状态" value={woStats.map((w) => `${w.status}:${w.c}`).join(" ") || "—"} accent="violet" />
            <StatCard label="效果回流月份" value={metrics.length} sub="已回填数据月数" accent="amber" />
          </div>
          <Panel title="执行进度板" desc="各工单当前环节与进度" right={<Link className="btn-ghost btn-sm" href="/console/workorders">工单中台 →</Link>}>
            {(d.prepare(`SELECT no,title,status FROM workorders WHERE county_id=? ORDER BY updated_at DESC LIMIT 8`).all(countyId) as any[]).map((w) => (
              <div key={w.no} className="flex items-center justify-between text-sm py-2 border-b border-slate-100">
                <span>{w.no} · {w.title}</span>
                <Badge color={w.status === "delivered" ? "green" : w.status === "sample_pending" ? "amber" : "blue"}>{w.status}</Badge>
              </div>
            ))}
          </Panel>
          <Panel title="效果板（实测转化漏斗）" desc="数据来自 OPC/商家回填，对照基准自动评估" right={<Link className="btn-ghost btn-sm" href="/console/notifications">提醒中心 →</Link>}>
            {metrics.length === 0 ? <p className="text-sm text-slate-400">暂无回流数据——请在工单详情页回填每周实测值。</p> : (
              <table className="w-full text-xs">
                <thead><tr><th className="th">月份</th><th className="th">曝光</th><th className="th">咨询(率)</th><th className="th">到店(率)</th><th className="th">成交(率)</th><th className="th">复购</th><th className="th">转介绍</th></tr></thead>
                <tbody>
                  {metrics.map((m) => (
                    <tr key={m.id}>
                      <td className="td">{m.month}</td><td className="td">{m.exposure}</td>
                      <td className="td">{m.inquiries}（{m.exposure ? Math.round((m.inquiries / m.exposure) * 100) : 0}%）</td>
                      <td className="td">{m.visits}（{m.inquiries ? Math.round((m.visits / m.inquiries) * 100) : 0}%）</td>
                      <td className="td">{m.deals}（{m.visits ? Math.round((m.deals / m.visits) * 100) : 0}%）</td>
                      <td className="td">{m.repeat_cnt}</td><td className="td">{m.referral_cnt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
