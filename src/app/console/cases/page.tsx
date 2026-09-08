import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge } from "@/components/ui";
import { ensureSeedExtras } from "@/lib/seed-extras";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function CasesPage({ searchParams }: { searchParams: Promise<any> }) {
  await requireRole(["admin", "region", "opc"]);
  ensureSeedExtras();
  const sp: any = await searchParams;
  const d = db();
  const cat = sp.cat || "";
  const industries = d.prepare("SELECT code,name FROM industries ORDER BY id").all() as any[];
  const cases = (cat
    ? d.prepare("SELECT * FROM case_studies WHERE industry_code=? ORDER BY id").all(cat)
    : d.prepare("SELECT * FROM case_studies ORDER BY id").all()) as any[];

  return (
    <div>
      <PageHeader title="行业标杆案例库" desc="全国知名县域案例 + 可复制的打法拆解（商家 P1：眼见为实的参照系）。点「套用到我的县」自动匹配行业生成全流程方案。" />
      <div className="flex flex-wrap gap-1.5 mb-4">
        <Link href="/console/cases" className={`badge ${!cat ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>全部</Link>
        {industries.map((i: any) => (
          <Link key={i.code} href={`/console/cases?cat=${i.code}`} className={`badge ${cat === i.code ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-600 hover:border-indigo-300"}`}>{i.name}</Link>
        ))}
      </div>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {cases.map((cs: any) => {
          const ind = industries.find((i: any) => i.code === cs.industry_code);
          return (
            <div key={cs.id} className="card p-4 flex flex-col">
              <div className="flex items-center justify-between gap-2">
                <Badge color="blue">{ind?.name || cs.industry_code}</Badge>
                <span className="text-xs text-slate-400">{cs.province} {cs.county}</span>
              </div>
              <h3 className="font-semibold text-sm mt-2">{cs.title}</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed flex-1">{cs.playbook}</p>
              <div className="text-xs font-medium text-emerald-700 mt-2">📊 {cs.metrics}</div>
              <Link className="btn-ghost btn-sm mt-3 justify-center" href={`/console/industries/${cs.industry_code}`}>⚡ 套用到我的县（生成同款打法）</Link>
            </div>
          );
        })}
      </div>
      {cases.length === 0 && <Panel title="提示"><p className="text-sm text-slate-500">该行业暂无案例。</p></Panel>}
    </div>
  );
}
