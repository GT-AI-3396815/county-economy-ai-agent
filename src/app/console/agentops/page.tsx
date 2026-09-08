import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, StatCard, Badge } from "@/components/ui";
import { AGENTS, AGENT_STYLES, AGENT_KEYS } from "@/lib/types";
import Link from "next/link";

export const dynamic = "force-dynamic";

// 物料类型 → 主责员工
const MATERIAL_AGENT: Record<string, string> = {
  video_script: "visual", poster: "visual",
  moments: "marketing", campaign: "marketing",
  scripts: "sales", manual: "sales",
  faq: "service", referral: "service", sop: "service",
  diagnosis: "brand", county_report: "brand", gov_brand: "brand", gov_promo: "brand",
  gov_calendar: "marketing", gov_pack: "brand",
};

export default async function AgentOpsPage() {
  await requireRole(["admin", "region"]);
  const d = db();
  const wos = d.prepare("SELECT materials FROM workorders").all() as any[];
  const agentStats: Record<string, { items: number; viaLive: number; viaMock: number; last: string }> = {};
  for (const k of AGENT_KEYS) agentStats[k] = { items: 0, viaLive: 0, viaMock: 0, last: "—" };
  for (const w of wos) {
    let mats: any[] = [];
    try { mats = JSON.parse(w.materials || "[]"); } catch { }
    for (const m of mats) {
      const ag = MATERIAL_AGENT[m.type];
      if (!ag) continue;
      agentStats[ag].items += m.qty || 1;
      if (m.via === "live") agentStats[ag].viaLive++; else agentStats[ag].viaMock++;
      if (m.ts && (agentStats[ag].last === "—" || String(m.ts) > agentStats[ag].last)) agentStats[ag].last = String(m.ts);
    }
  }
  const apiStats = d.prepare("SELECT kind, COUNT(*) c, ROUND(AVG(latency_ms)) lat FROM api_logs GROUP BY kind").all() as any[];
  const totalItems = Object.values(agentStats).reduce((a, b) => a + b.items, 0);
  const cfg = (d.prepare("SELECT * FROM api_config WHERE id=1").get() as any) || {};

  return (
    <div>
      <PageHeader title="AI 员工运营（AgentOps）" desc="5位AI员工的运行看板：人设与方法论、物料产出量、实时/模板通道占比、最近活动；对接接口管理中心算力配置。" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="累计物料产出" value={totalItems} sub="全员工合计（含批量）" />
        <StatCard label="实时通道调用" value={apiStats.find((s) => s.kind === "live")?.c || 0} sub={`平均 ${apiStats.find((s) => s.kind === "live")?.lat || 0} ms`} accent="emerald" />
        <StatCard label="模板引擎调用" value={apiStats.find((s) => s.kind === "mock")?.c || 0} sub={`平均 ${apiStats.find((s) => s.kind === "mock")?.lat || 0} ms`} accent="amber" />
        <StatCard label="算力通道" value={cfg.enabled ? "实时模型" : "本地模板"} sub={cfg.enabled ? cfg.model : "接口中心可配置"} accent="violet" />
      </div>

      <div className="grid xl:grid-cols-5 md:grid-cols-2 gap-4">
        {AGENT_KEYS.map((k) => {
          const a = AGENTS[k];
          const st = agentStats[k];
          const liveRatio = st.items ? Math.round((st.viaLive / Math.max(st.viaLive + st.viaMock, 1)) * 100) : 0;
          return (
            <div key={k} className="card p-4">
              <div className="flex items-center gap-2 mb-2">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold ${AGENT_STYLES[k].chip}`}>{a.name.slice(0, 1)}</div>
                <div>
                  <div className="text-sm font-semibold">{a.name}</div>
                  <div className="text-[11px] text-slate-400">{a.title}</div>
                </div>
              </div>
              <p className="text-xs text-slate-500 mb-3 line-clamp-3">{a.desc}</p>
              <div className="text-2xl font-bold">{st.items}</div>
              <div className="text-[11px] text-slate-400 mb-2">累计产出物料（件）</div>
              <div className="flex items-center gap-1.5 mb-2">
                <Badge color="green">实时 {liveRatio}%</Badge>
                <Badge color="gray">模板 {100 - liveRatio}%</Badge>
              </div>
              <div className="text-[11px] text-slate-400">最近活动：{st.last}</div>
              <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">负责发售系统：{a.systems}</div>
            </div>
          );
        })}
      </div>

      <Panel title="方法论迭代系统（LS10）" desc="一线打法回传 → 总部评审 → 小范围验证 → 模板化封装 → 全网下发 36个行业模板库">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <span className="badge bg-indigo-50 text-indigo-700">回传</span>→<span className="badge bg-indigo-50 text-indigo-700">评审</span>→<span className="badge bg-indigo-50 text-indigo-700">验证</span>→<span className="badge bg-indigo-50 text-indigo-700">封装</span>→<span className="badge bg-emerald-50 text-emerald-700">下发</span>
          <Link className="text-indigo-600 text-xs" href="/console/launch">查看 10大发售系统 →</Link>
        </div>
      </Panel>
    </div>
  );
}
