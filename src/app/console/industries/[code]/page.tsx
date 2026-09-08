import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, Crumbs } from "@/components/ui";
import { FullFlowPanel, QuickPlanPanel } from "@/components/client";
import { AGENTS, AGENT_KEYS, AGENT_STYLES } from "@/lib/types";
import { LAUNCH_SYSTEMS } from "@/lib/data/launch";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function IndustryDetail({ params }: { params: Promise<{ code: string }> }) {
  await requireRole(["admin", "region"]);
  const { code } = await params;
  const d = db();
  const ind = d.prepare("SELECT * FROM industries WHERE code=?").get(code) as any;
  if (!ind) return <div>行业不存在</div>;
  const pains = JSON.parse(ind.pains || "[]");
  const feats = JSON.parse(ind.agent_features || "{}");
  const merchants = d.prepare("SELECT m.*, c.name AS county FROM merchants m LEFT JOIN counties c ON c.id=m.county_id WHERE m.industry_code=?").all(code) as any[];

  return (
    <div>
      <Crumbs items={[{ href: "/console/industries", label: "行业集市" }, { label: ind.name }]} />
      <PageHeader title={`${ind.name} · 五员工智能体工作台`} desc={`行业关键词：${ind.keywords}。公式：10大发售系统 + 行业知识库 + 县域痛点定制 + 行业模板 = 5位协同虚拟员工`} />

      <Panel title="一键全流程方案（五大员工接力）" desc="选择县域后触发：诊断 → 全案 → 内容 → 话术 → 交付，一条链跑通">
        <FullFlowPanel code={ind.code} />
      </Panel>

      <div className="grid md:grid-cols-2 gap-4 mb-5">
        <Panel title="降本增效 · 获客专项产出（商家实用）" desc="围绕降本增效（CAC/损耗/排产/连带测算）与获客（30 天作战日历）的高品质产出">
        <QuickPlanPanel code={ind.code} />
      </Panel>

      <Panel title="县域痛点定制（行业知识库）">
          <ul className="text-sm space-y-2 list-disc pl-5 text-slate-600">
            {pains.map((p: string) => <li key={p}>{p}</li>)}
          </ul>
        </Panel>
        <Panel title="行业商家台账">
          {merchants.length === 0 ? <p className="text-sm text-slate-400">该行业暂无在库商家</p> : (
            <div className="space-y-1.5 text-sm">
              {merchants.slice(0, 8).map((m) => (
                <div key={m.id} className="flex justify-between border-b border-slate-50 py-1">
                  <span>{m.name} <span className="text-slate-400">· {m.county || "—"}</span></span>
                  <Badge color={m.status === "signed" ? "green" : "amber"}>{m.status === "signed" ? "已签约" : "意向"}</Badge>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid xl:grid-cols-5 md:grid-cols-2 gap-4">
        {AGENT_KEYS.map((k) => {
          const a = AGENTS[k];
          const items: string[] = feats[k] || [];
          return (
            <div key={k} className="card p-4">
              <div className="flex items-center gap-2 mb-2">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${AGENT_STYLES[k].chip}`}>{a.name.slice(0, 1)}</div>
                <div>
                  <div className="text-sm font-semibold">{a.name}</div>
                  <div className="text-[11px] text-slate-400">{a.title}</div>
                </div>
              </div>
              <p className="text-xs text-slate-500 mb-2">{a.desc}</p>
              <div className="space-y-1.5 mb-3">
                {items.map((it) => (
                  <div key={it} className="text-xs bg-slate-50 rounded-md px-2 py-1.5 text-slate-600">{it}</div>
                ))}
              </div>
              <div className="text-[11px] text-slate-400 border-t border-slate-100 pt-2">
                发售系统：{LAUNCH_SYSTEMS.filter((l) => l.owner_agent === k).map((l) => l.name).join("、") || "—"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
