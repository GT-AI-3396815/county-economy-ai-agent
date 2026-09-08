import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, StatCard } from "@/components/ui";
import { AGENTS } from "@/lib/types";
import { TRACKS } from "@/lib/data/launch";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function IndustriesPage({ searchParams }: { searchParams: Promise<any> }) {
  await requireRole(["admin", "region"]);
  await searchParams;
  const sp: any = await searchParams;
  const d = db();
  const cat = sp.cat || "";
  const industries = (cat
    ? d.prepare("SELECT * FROM industries WHERE category=? ORDER BY id").all(cat)
    : d.prepare("SELECT * FROM industries ORDER BY id").all()) as any[];
  const cats = d.prepare("SELECT DISTINCT category FROM industries").all() as any[];
  const merchantsByInd: Record<string, number> = {};
  for (const m of d.prepare("SELECT industry_code, COUNT(*) c FROM merchants GROUP BY industry_code").all() as any[]) merchantsByInd[m.industry_code] = m.c;

  return (
    <div>
      <PageHeader title="③ 36个行业五员工智能体集市" desc="县域痛点定制 + 行业知识库 + 10大发售系统 + 行业模板 = 5 位协同虚拟员工。进入任一行业，可一键触发全流程方案。" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="行业智能体" value={industries.length} sub={`共 36 个行业 · ${cats.length} 大类`} />
        <StatCard label="虚拟员工/行业" value="5 位" sub="180 个垂直 AI 岗位池" accent="emerald" />
        <StatCard label="一县一品政企通道" value={`${TRACKS.length} 大赛道`} sub="农特产/文旅/工业/非遗" accent="violet" />
        <StatCard label="已服务行业商家" value={Object.values(merchantsByInd).reduce((a, b) => a + b, 0)} accent="amber" />
      </div>

      <div className="flex flex-wrap gap-1.5 mb-4">
        <Link href="/console/industries" className={`badge ${!cat ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>全部</Link>
        {cats.map((c: any) => (
          <Link key={c.category} href={`/console/industries?cat=${encodeURIComponent(c.category)}`} className={`badge ${cat === c.category ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-600 hover:border-indigo-300"}`}>{c.category}</Link>
        ))}
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {industries.map((ind) => {
          const feats = JSON.parse(ind.agent_features || "{}");
          return (
            <Link key={ind.code} href={`/console/industries/${ind.code}`} className="card p-4 hover:border-indigo-300 hover:shadow-md transition-all block">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">{ind.name}</h3>
                <Badge color="blue">{ind.category}</Badge>
              </div>
              <div className="text-xs text-slate-400 mt-0.5">{ind.keywords}</div>
              <div className="mt-3 space-y-1.5">
                {Object.keys(AGENTS).map((k) => (
                  <div key={k} className="text-xs flex gap-1.5 items-start">
                    <Badge color={AGENTS[k as keyof typeof AGENTS].color}>{AGENTS[k as keyof typeof AGENTS].name}</Badge>
                    <span className="text-slate-500 line-clamp-1">{(feats[k] || []).slice(0, 2).join("；")}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 text-xs text-indigo-600 font-medium">进入行业 → 一键生成全流程方案</div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
