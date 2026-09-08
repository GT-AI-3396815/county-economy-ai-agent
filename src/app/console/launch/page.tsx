import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge } from "@/components/ui";
import { AGENTS } from "@/lib/types";
import Link from "next/link";
import { LaunchUsePanel } from "@/components/client";

export const dynamic = "force-dynamic";

export default async function LaunchPage() {
  await requireRole(["admin", "region"]);
  const d = db();
  const systems = d.prepare("SELECT * FROM launch_systems ORDER BY sort").all() as any[];

  return (
    <div>
      <Panel title="⚡ 使用发售系统（不只是介绍）" desc="选择系统 + 县域 + 行业，一键生成本系统的落地执行工具包：动作清单 / 30 天节奏表 / 话术物料包 / 考核 KPI / 避坑清单">
    <LaunchUsePanel systems={systems.map((s2) => ({ code: s2.code, name: s2.name }))} />
  </Panel>
  <PageHeader title="② 10大发售系统" desc="行业 × 县域 × 老板人设三大变量全部参数化，任何一个行业进任何一个县城，按系统推演即可直接落地。" />
      <div className="grid md:grid-cols-2 gap-4">
        {systems.map((s, i) => {
          const a = AGENTS[s.owner_agent as keyof typeof AGENTS];
          const deliverables = JSON.parse(s.deliverables || "[]");
          return (
            <div key={s.code} className="card p-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white flex items-center justify-center font-bold text-sm">{String(i + 1).padStart(2, "0")}</div>
                <div className="flex-1">
                  <h3 className="font-semibold">{s.name}</h3>
                  <div className="text-xs text-slate-400">{s.code} · 主责：<Link className="text-indigo-600" href="/console/industries">{a?.name}</Link></div>
                </div>
              </div>
              <p className="text-sm text-slate-600 mt-3">{s.summary}</p>
              <div className="mt-3 bg-slate-50 rounded-lg p-3 text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-700">推演框架：</span>{s.framework}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {deliverables.map((x: string) => <Badge key={x} color="emerald">📄 {x}</Badge>)}
              </div>
            </div>
          );
        })}
      </div>
      <Panel title="方法论迭代系统（总部中台）" desc="LS10：一线打法回传 → 总部评审 → 小范围验证 → 模板化 → 全网下发">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <span className="badge bg-indigo-50 text-indigo-700">回传</span>→<span className="badge bg-indigo-50 text-indigo-700">评审</span>→<span className="badge bg-indigo-50 text-indigo-700">验证</span>→<span className="badge bg-indigo-50 text-indigo-700">封装</span>→<span className="badge bg-emerald-50 text-emerald-700">下发 36个行业模板库</span>
        </div>
      </Panel>
    </div>
  );
}
