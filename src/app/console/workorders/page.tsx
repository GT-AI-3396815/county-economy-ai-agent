import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, StatCard } from "@/components/ui";
import { createWorkorderAction, claimWorkorderAction } from "@/lib/actions";
import { SubmitButton } from "@/components/client";
import { WO_STATUS, NORMAL_STEPS } from "@/lib/types";
import { GOV_STEPS } from "@/lib/data/launch";
import Link from "next/link";
import { allCounties } from "@/lib/lookups";

export const dynamic = "force-dynamic";

export default async function WorkordersPage({ searchParams }: { searchParams: Promise<any> }) {
  const user = await requireRole(["admin", "region"]);
  await searchParams;
  const sp: any = await searchParams;
  const d = db();
  const kind = sp.kind || "";
  const woSql = `SELECT w.*, c.name AS county, c.province, u.name AS opc_name FROM workorders w
    LEFT JOIN counties c ON c.id=w.county_id LEFT JOIN users u ON u.id=w.opc_id
    ${kind ? "WHERE w.kind=?" : ""} ORDER BY w.updated_at DESC, w.id DESC`;
  const wos = kind ? d.prepare(woSql).all(kind) as any[] : d.prepare(woSql).all() as any[];

  const counts = d.prepare("SELECT kind, status, COUNT(*) c FROM workorders GROUP BY kind, status").all() as any[];
  const cnt = (k: string, st: string) => counts.find((x) => x.kind === k && x.status === st)?.c || 0;

  return (
    <div>
      <PageHeader title="⑤ 工单交付中台" desc="普通链路：采集 → 诊断 → 生成 → 验收 → 交付；政企专项：10 步全流程。样片未验收，禁止批量生产。" />

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-5">
        <StatCard label="在途工单" value={wos.filter((w) => !["delivered"].includes(w.status)).length} />
        <StatCard label="样片待验收" value={cnt("normal", "sample_pending") + cnt("gov", "sample_pending")} sub="驳回可重新生成" accent="amber" />
        <StatCard label="已交付" value={(d.prepare("SELECT COUNT(*) c FROM workorders WHERE status='delivered'").get() as any).c} accent="emerald" />
        <StatCard label="政企专项" value={(d.prepare("SELECT COUNT(*) c FROM workorders WHERE kind='gov'").get() as any).c} sub="10 步流程" accent="violet" />
        <StatCard label="OPC 待采集" value={(d.prepare("SELECT COUNT(*) c FROM workorders WHERE status='open'").get() as any).c} accent="rose" />
      </div>

      <Panel title="新建工单" desc="支持商家工单与政企专项工单；政企工单走 10 步专属链路">
        <form action={createWorkorderAction} className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
          <div>
            <label className="label">类型</label>
            <select name="kind" className="input"><option value="normal">商家工单</option><option value="gov">政企专项工单</option></select>
          </div>
          <div>
            <label className="label">县域</label>
            <select name="county_id" className="input">
              {allCounties().map((c) => <option key={c.id} value={c.id}>{c.province}·{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">行业</label>
            <select name="industry_code" className="input">
              <option value="">（政企可留空）</option>
              {d.prepare("SELECT code,name FROM industries").all().map((i: any) => <option key={i.code} value={i.code}>{i.name}</option>)}
            </select>
          </div>
          <div className="md:col-span-1">
            <label className="label">标题</label>
            <input name="title" className="input" placeholder="如：曹县汉服店内容交付" />
          </div>
          <SubmitButton>创建工单</SubmitButton>
        </form>
      </Panel>

      <div className="flex gap-1.5 mb-4">
        {[["", "全部"], ["normal", "商家工单"], ["gov", "政企专项"]].map(([k, label]) => (
          <Link key={k} href={`/console/workorders${k ? `?kind=${k}` : ""}`} className={`badge ${kind === k ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>{label}</Link>
        ))}
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {wos.map((w) => {
          const steps = w.kind === "gov" ? GOV_STEPS.map((s) => s.name) : NORMAL_STEPS;
          const stepIdx = w.kind === "gov" ? w.gov_step : w.step_index;
          return (
            <Link key={w.id} href={`/console/workorders/${w.id}`} className="card p-4 block hover:border-indigo-300 hover:shadow-md transition-all">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold truncate">{w.no}</span>
                <Badge color={w.status === "delivered" ? "green" : w.status === "sample_pending" ? "amber" : w.status === "sample_rejected" ? "red" : w.status === "sample_approved" || w.status === "batch_done" ? "blue" : "gray"}>
                  {WO_STATUS[w.status] || w.status}
                </Badge>
              </div>
              <div className="text-sm text-slate-700 mt-1.5 line-clamp-1">{w.title}</div>
              <div className="text-xs text-slate-400 mt-0.5">{w.province}·{w.county} · {w.kind === "gov" ? "政企10步" : "普通5步"} · OPC：{w.opc_name || "待认领"}</div>
              <div className="mt-3 flex gap-1">
                {steps.map((s, i) => (
                  <div key={s} className="flex-1 text-center">
                    <div className={`h-1.5 rounded-full ${i < stepIdx ? "bg-indigo-500" : i === stepIdx ? "bg-amber-400" : "bg-slate-200"}`} />
                    <div className="text-[10px] text-slate-400 mt-1 truncate">{s}</div>
                  </div>
                ))}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
