import { requireUser } from "@/lib/auth";
import { StatCard, PageHeader, Panel, Badge } from "@/components/ui";
import { AGENTS, AGENT_STYLES } from "@/lib/types";
import { defaultVersion, type SysVersion } from "@/lib/auth";
import { POLICIES } from "@/lib/data/policies";
import { BENCH_ENTERPRISES, BENCH_PERSONS, monthlyBench } from "@/lib/data/benchmarks";
import { cookies } from "next/headers";
import Link from "next/link";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const user = await requireUser();
  const store = await cookies();
  const verRaw = store.get("sysver")?.value;
  const version: SysVersion = verRaw === "biz" || verRaw === "gov" ? (verRaw as SysVersion) : defaultVersion(user.role);
  const d = db();
  const q = (sql: string) => (d.prepare(sql).get() as any);
  const counties = q("SELECT COUNT(*) c FROM counties").c;
  const provinces = q("SELECT COUNT(DISTINCT province) c FROM counties").c;
  const merchants = q("SELECT COUNT(*) c FROM merchants").c;
  const govProjects = q("SELECT COUNT(*) c FROM gov_projects").c;
  const orderAgg = q("SELECT COUNT(*) c, COALESCE(SUM(amount),0) amt FROM orders WHERE status IN ('signed','delivering','done')");
  const wos = q("SELECT COUNT(*) c FROM workorders");
  const wosPending = q("SELECT COUNT(*) c FROM workorders WHERE status IN ('open','diagnosing','generating','sample_pending','sample_rejected')").c;
  const opcs = q("SELECT COUNT(*) c FROM users WHERE role='opc'").c;
  const apiOk = q("SELECT COUNT(*) c FROM api_logs WHERE status='ok'").c;
  const topCounties = d.prepare("SELECT id,name,province,specialties,gdp_yi,econ_grade FROM counties ORDER BY gdp_yi DESC LIMIT 6").all() as any[];
  const topCases = d.prepare("SELECT * FROM case_studies ORDER BY id DESC LIMIT 6").all() as any[];
  const recentAudit = d.prepare("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 8").all() as any[];
  const recentWo = d.prepare("SELECT no,kind,title,status FROM workorders ORDER BY id DESC LIMIT 6").all() as any[];

  return (
    <div>
      <PageHeader title="县域信息" desc={version === "gov" ? "政务版 · 面向县域政府：战略研判、工程督办、政企合作。从领导驾驶舱进入 30 秒总览。" : "商家版 · 面向县域商家：5位AI员工协同 10大发售系统，让生意被看见、被信任、被成交。"} />

      {version === "gov" ? (
        <div className="card p-4 mb-5 flex flex-wrap gap-2 items-center border-l-4 border-l-indigo-500">
          <span className="badge bg-indigo-50 text-indigo-700">🏛️ 政务版</span>
          <span className="text-sm text-slate-600 flex-1">今日建议动作：查看本月行动重点 → 过一遍工程红黄灯 → 更新领导班子核实台账。</span>
          <Link className="btn-primary btn-sm" href="/console/leader">领导驾驶舱</Link>
          <Link className="btn-ghost btn-sm" href="/console/supervision">工程督办</Link>
          <Link className="btn-ghost btn-sm" href="/console/map/compare">对标县对比</Link>
        </div>
      ) : (
        <div className="card p-4 mb-5 flex flex-wrap gap-2 items-center border-l-4 border-l-emerald-500">
          <span className="badge bg-emerald-50 text-emerald-700">🏪 商家版</span>
          <span className="text-sm text-slate-600 flex-1">今日建议动作：看行业案例找对标 → 生成/验收本周物料 → 回填上周效果数据。</span>
          <Link className="btn-primary btn-sm" href="/console/industries">行业集市</Link>
          <Link className="btn-ghost btn-sm" href="/console/cases">案例库</Link>
          <Link className="btn-ghost btn-sm" href="/console/workorders">我的交付</Link>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="县域经济点位（档案库）" value={`${counties} / 1836`} sub={`覆盖 ${provinces} 个省级行政区`} />
        <StatCard label="签约商家 / 政企项目" value={`${merchants} / ${govProjects}`} sub="订单与交付引擎驱动" accent="emerald" />
        <StatCard label="有效订单金额" value={`¥${(orderAgg.amt / 10000).toFixed(1)} 万`} sub={`订单 ${orderAgg.c} 个`} accent="amber" />
        <StatCard label="进行中工单" value={wosPending} sub={`累计 ${wos.c} 张 · OPC ${opcs} 人`} accent="violet" />
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {version === "gov" ? (
          <Panel title="国家县域经济政策解读" desc="与政务版功能直接衔接的政策主线 · 落地机会 · 对应模块（要点供决策参考，以官方发布为准）">
            <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
              {POLICIES.map((p) => (
                <div key={p.title} className="border border-slate-100 rounded-lg p-3 hover:border-indigo-200 transition-colors">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-sm">{p.title}</b>
                    <Badge color="blue">{p.issuer}</Badge>
                    <Badge color="gray">{p.year}</Badge>
                  </div>
                  <ul className="text-xs text-slate-600 mt-1.5 space-y-0.5 list-disc pl-4">
                    {p.points.map((x) => <li key={x}>{x}</li>)}
                  </ul>
                  <div className="text-xs mt-1.5"><span className="font-medium text-emerald-700">落地机会：</span><span className="text-slate-600">{p.opportunity}</span></div>
                  <Link className="text-xs text-indigo-600 hover:underline" href={p.module.href}>→ 在{p.module.label}中落地</Link>
                </div>
              ))}
            </div>
          </Panel>
        ) : (
                  <Panel title="县域商业 · 行业最新政策与信息" desc="国家与地方政策主线 + 产业动态，帮助商家把握方向（要点解读，以官方发布为准）">
          <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
            {POLICIES.map((pol) => (
              <div key={pol.title} className="border border-slate-100 rounded-lg p-3 hover:border-emerald-200 transition-colors">
                <div className="flex flex-wrap items-center gap-2">
                  <b className="text-sm">{pol.title}</b>
                  <Badge color="green">{pol.issuer}</Badge>
                  <Badge color="gray">{pol.year}</Badge>
                </div>
                <ul className="text-xs text-slate-600 mt-1.5 space-y-0.5 list-disc pl-4">
                  {pol.points.map((x) => <li key={x}>{x}</li>)}
                </ul>
                <div className="text-xs mt-1.5"><span className="font-medium text-emerald-700">商家机会：</span><span className="text-slate-600">{pol.opportunity}</span></div>
              </div>
            ))}
          </div>
        </Panel>
        )}

        <div className="space-y-5">
        <Panel title="🏆 做得好的县域城市月榜" desc="按档案库 GDP 与产业集聚度排序，每月更新（点击可查看完整档案与对标）">
          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
            {topCounties.map((b, i) => (
              <Link key={b.id} href={`/console/map/${b.id}`} className="block border border-slate-100 rounded-lg p-3 hover:border-indigo-200">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs flex items-center justify-center font-bold">{i + 1}</span>
                  <b className="text-sm">{b.province}·{b.name}</b>
                  <Badge color="blue">{b.econ_grade} 档</Badge>
                  <span className="text-xs text-slate-400 ml-auto">GDP {Math.round(b.gdp_yi)} 亿</span>
                </div>
                <div className="text-xs text-slate-500 mt-1">产业：{b.specialties || "—"}——县域启示：单品集聚 + 公共品牌 + 内容中台，是所有标杆县的共同路径。</div>
              </Link>
            ))}
          </div>
        </Panel>
          <Panel title="🌟 做得好的标杆案例 · 深度解读" desc="全国县域标杆案例每月精选，拆解可复制打法">
          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
            {topCases.map((b) => (
              <details key={b.id} className="border border-slate-100 rounded-lg">
                <summary className="px-3 py-2 cursor-pointer text-sm flex items-center gap-2 flex-wrap">
                  <b>{b.county} · {b.title}</b>
                  <Badge color="green">{b.province}</Badge>
                </summary>
                <div className="px-4 pb-3 text-xs text-slate-600 leading-relaxed">
                  <b className="text-emerald-700">打法拆解：</b>{b.playbook}
                  <div className="mt-1.5"><b className="text-indigo-700">核心指标：</b>{b.metrics}</div>
                </div>
              </details>
            ))}
          </div>
        </Panel>
        </div>
      </div>
    </div>
  );
}
