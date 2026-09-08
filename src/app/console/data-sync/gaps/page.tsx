import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, Crumbs } from "@/components/ui";
import { listGaps, gapStats } from "@/lib/county-intel";
import { createBackfillAction } from "@/lib/actions";
import { SubmitButton } from "@/components/client";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function GapsPage({ searchParams }: { searchParams: Promise<any> }) {
  await requireRole(["admin", "region"]);
  const sp: any = await searchParams;
  const d = db();
  const province = sp.province || "";
  const provinces = d.prepare("SELECT DISTINCT province FROM counties ORDER BY province").all() as any[];
  const gaps = listGaps(province, 50);
  const stats = gapStats();
  const backfillOpen = (d.prepare("SELECT COUNT(*) c FROM workorders WHERE kind='backfill' AND status='open'").get() as any).c;

  return (
    <div>
      <Crumbs items={[{ href: "/console/data-sync", label: "数据同步中心" }, { label: "字段缺失县清单" }]} />
      <PageHeader title="数据缺口下钻（字段缺失县清单）" desc={`档案齐备 ${stats.clean} 县 · 轻微缺失(≤2项) ${stats.minor} 县 · 重点缺失(>2项) ${stats.major} 县 · 当前待处理补录工单 ${backfillOpen} 张`} />
      <Panel title="按省筛选并派单" desc="选择省份后列出缺失最多的 50 个县；生成的补录任务自动进入 OPC 任务池（标题含缺失字段清单）">
        <div className="flex flex-wrap gap-2 items-end">
          <form action="/console/data-sync/gaps" className="flex gap-2 items-end">
            <div>
              <label className="label">省份</label>
              <select name="province" defaultValue={province} className="input w-40">
                <option value="">全国</option>
                {provinces.map((p: any) => <option key={p.province} value={p.province}>{p.province}</option>)}
              </select>
            </div>
            <button className="btn-ghost">筛选</button>
          </form>
          <form action={createBackfillAction} className="flex gap-2 items-end">
            <input type="hidden" name="province" value={province} />
            <div><label className="label">一次派单县数</label><input name="limit" type="number" defaultValue={10} min={1} max={50} className="input w-24" /></div>
            <SubmitButton className="btn-primary" pendingText="派单中…">📤 生成补录任务派给 OPC</SubmitButton>
          </form>
          <Link className="btn-ghost btn-sm mb-0.5" href="/console/opc">查看 OPC 任务池 →</Link>
        </div>
      </Panel>
      <Panel title={`缺失县清单（${gaps.length} 个，按缺失程度排序）`}>
        <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
          <table className="w-full">
            <thead className="sticky top-0 bg-white"><tr><th className="th">县域</th><th className="th">区划码</th><th className="th">缺失字段</th><th className="th">缺失数</th><th className="th">档案</th></tr></thead>
            <tbody>
              {gaps.map((g) => (
                <tr key={g.id} className="hover:bg-slate-50">
                  <td className="td font-medium">{g.province}·{g.name}</td>
                  <td className="td font-mono text-xs text-slate-400">{g.code}</td>
                  <td className="td">
                    <div className="flex flex-wrap gap-1">
                      {g.missing.map((m) => <Badge key={m} color="amber">{m}</Badge>)}
                    </div>
                  </td>
                  <td className="td"><b className={g.score > 2 ? "text-rose-600" : "text-amber-600"}>{g.score}</b></td>
                  <td className="td"><Link className="text-indigo-600 hover:underline" href={`/console/map/${g.id}`}>查看</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
