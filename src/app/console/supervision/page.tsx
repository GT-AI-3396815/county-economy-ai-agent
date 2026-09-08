import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge } from "@/components/ui";
import { updateInitiativeAction, initInitiativesAction } from "@/lib/actions";
import { SubmitButton } from "@/components/client";
import { ensureSeedExtras } from "@/lib/seed-extras";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function SupervisionPage({ searchParams }: { searchParams: Promise<any> }) {
  await requireRole(["admin", "region"]);
  ensureSeedExtras();
  const sp: any = await searchParams;
  const d = db();
  const rows = d.prepare(`SELECT i.*, c.name county, c.province FROM initiatives i JOIN counties c ON c.id=i.county_id ORDER BY i.county_id, i.id`).all() as any[];
  const byCounty = new Map<number, any[]>();
  for (const r of rows) { if (!byCounty.has(r.county_id)) byCounty.set(r.county_id, []); byCounty.get(r.county_id)!.push(r); }
  const countyIds = [...byCounty.keys()];
  // 县域选择器：默认选中 searchParams.county（领导驾驶舱跳转带县），否则第一个有工程的县
  const countyIdsWithInit = countyIds.map((id) => (d.prepare("SELECT name, province FROM counties WHERE id=?").get(id) as any));
  const allList = d.prepare("SELECT id, name, province FROM counties ORDER BY province, gdp_yi DESC").all() as any[];
  const selected = Number(sp.county || 0);
  // 尊重用户所选县：即使该县还没有工程任务也显示该县（空状态提供初始化按钮），绝不静默跳到别的县
  const valid = selected || countyIds[0] || 0;
  const shown = valid ? (byCounty.get(valid) || []) : rows;
  const shownCounty = valid ? (d.prepare("SELECT name, province FROM counties WHERE id=?").get(valid) as any || null) : null;
  const red = shown.filter((r) => r.status === "red").length;
  const yellow = shown.filter((r) => r.status === "yellow").length;

  return (
    <div>
      <PageHeader title="工程督办看板" desc="十大工程按县分解为可勾选任务：进度百分比、红黄绿灯预警，月度拉练后在此更新（领导决策 P1 工具）。">
        <form action="/console/supervision" className="flex gap-2 items-center">
          <select name="county" defaultValue={String(valid)} className="input py-1.5 text-sm">
            {allList.map((c) => <option key={c.id} value={c.id}>{c.province}·{c.name}{byCounty.has(c.id) ? "" : "（暂无工程）"}</option>)}
          </select>
          <button className="btn-ghost btn-sm whitespace-nowrap">查看该县</button>
        </form>
        <span className="badge bg-rose-50 text-rose-700">红灯 {red}</span>
        <span className="badge bg-amber-50 text-amber-700">黄灯 {yellow}</span>
      </PageHeader>
      {shownCounty && shown.length > 0 && (
        <Panel title={<span>{shownCounty.province}{shownCounty.name} · 十大工程督办</span>} desc={`工程 ${shown.length} 项 · 平均进度 ${Math.round(shown.reduce((a, b) => a + b.progress, 0) / shown.length)}% · 目标节点 ${shown[0].target_date || "—"}`}
          right={<Link className="btn-ghost btn-sm" href={`/console/map/${valid}`}>县域档案</Link>}>
          <div className="space-y-3">
            {shown.map((it) => (
              <div key={it.id} className="flex flex-wrap items-center gap-3 border-b border-slate-100 pb-3">
                <Badge color={it.status === "green" ? "green" : it.status === "yellow" ? "amber" : "red"}>{it.status === "green" ? "正常" : it.status === "yellow" ? "关注" : "滞后"}</Badge>
                <div className="min-w-[220px] flex-1">
                  <div className="text-sm font-medium">{it.name} <span className="text-xs text-slate-400">· {it.owner}</span></div>
                  <div className="h-2 bg-slate-100 rounded-full mt-1.5 overflow-hidden">
                    <div className={`h-full rounded-full ${it.progress >= 80 ? "bg-emerald-500" : it.progress >= 40 ? "bg-indigo-500" : "bg-amber-500"}`} style={{ width: `${it.progress}%` }} />
                  </div>
                </div>
                <span className="text-sm font-bold w-12 text-right">{it.progress}%</span>
                <form action={updateInitiativeAction} className="flex gap-1.5 items-center">
                  <input type="hidden" name="id" value={it.id} />
                  <input name="progress" type="number" min={0} max={100} defaultValue={it.progress} className="input w-20 py-1 text-xs" />
                  <select name="status" defaultValue={it.status} className="input w-24 py-1 text-xs">
                    <option value="green">正常</option><option value="yellow">关注</option><option value="red">滞后</option>
                  </select>
                  <SubmitButton className="btn-ghost btn-sm" pendingText="…">更新</SubmitButton>
                </form>
              </div>
            ))}
          </div>
        </Panel>
      )}
      {shownCounty && shown.length === 0 && (
        <Panel title={`${shownCounty.province}${shownCounty.name} · 尚无工程任务`} desc="点击下方按钮按标准十大工程初始化（进度归零，由责任部门分解节点）">
          <form action={initInitiativesAction} className="flex gap-3 items-end">
            <input type="hidden" name="county_id" value={valid} />
            <SubmitButton pendingText="初始化中…">初始化十大工程</SubmitButton>
          </form>
        </Panel>
      )}
      {!shownCounty && <Panel title="暂无督办数据"><p className="text-sm text-slate-500">将在政企项目签约后自动初始化十大工程。</p></Panel>}
    </div>
  );
}
