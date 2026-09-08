import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, StatCard } from "@/components/ui";
import { computeCountyStats } from "@/lib/county-stats";
import { buildOnePager } from "@/lib/county-report";
import { ensureSeedExtras } from "@/lib/seed-extras";
import { initInitiativesAction } from "@/lib/actions";
import { SubmitButton } from "@/components/client";
import Link from "next/link";
import { allCounties } from "@/lib/lookups";

export const dynamic = "force-dynamic";

const MONTH_FOCUS: Record<number, string> = {
  1: "年货收官与返乡人才对接", 2: "品牌战略发布筹备", 3: "春季引爆与春耕备耕", 4: "百店百 IP 首批上线",
  5: "五一消费季与消费券", 6: "电商年中冲刺与升学经济", 7: "暑期研学与夜经济", 8: "精深加工园招商专场",
  9: "丰收节（年度最大战役）", 10: "国庆文旅黄金周", 11: "双十一与品牌维权月", 12: "年度复盘与来年部署",
};

export default async function LeaderPage({ searchParams }: { searchParams: Promise<any> }) {
  await requireRole(["admin", "region", "finance"]);
  ensureSeedExtras();
  const sp: any = await searchParams;
  const d = db();
  const counties = allCounties();
  const countyId = Number(sp.county || counties[0]?.id || 1);
  const c = d.prepare("SELECT * FROM counties WHERE id=?").get(countyId) as any;
  const stats = computeCountyStats(c);
  const initiatives = d.prepare("SELECT * FROM initiatives WHERE county_id=? ORDER BY progress DESC").all(countyId) as any[];
  const red = initiatives.filter((i) => i.status === "red");
  const yellow = initiatives.filter((i) => i.status === "yellow");
  const monthNow = new Date().getMonth() + 1;
  const alerts: string[] = [];
  const staleSamples = (d.prepare("SELECT COUNT(*) c FROM workorders WHERE status='sample_pending' AND updated_at < datetime('now','localtime','-3 days')").get() as any).c;
  if (staleSamples) alerts.push(`${staleSamples} 张工单样片待验收超过 3 天`);
  const redProjects = red.length;
  if (redProjects) alerts.push(`${redProjects} 项工程进度滞后（红灯）`);
  const newLeads = (d.prepare("SELECT COUNT(*) c FROM leads WHERE status='new'").get() as any).c;
  if (newLeads) alerts.push(`${newLeads} 条合作咨询线索待跟进`);
  const avgProgress = initiatives.length ? Math.round(initiatives.reduce((a, b) => a + b.progress, 0) / initiatives.length) : 0;

  return (
    <div>
      <PageHeader title="领导驾驶舱（决策版）" desc="书记/县长 30 秒一屏总览：本县坐标、本月重点、工程进度与预警。">
        <form action="/console/leader" className="flex gap-2 items-center">
          <select name="county" defaultValue={countyId} className="input py-1.5 text-sm">
            {counties.map((x) => <option key={x.id} value={x.id}>{x.province}·{x.name}</option>)}
          </select>
          <button className="btn-ghost btn-sm">切换县域</button>
        </form>
        <Link className="btn-ghost btn-sm" href={`/api/report/${countyId}?mode=onepager`} target="_blank">📋 一页纸汇报</Link>
        <Link className="btn-ghost btn-sm" href={`/api/brief/${countyId}`} target="_blank">📰 本月简报</Link>
      </PageHeader>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="全国坐标（1836 库）" value={`第 ${stats.nationalRank} 位`} sub={`超越 ${stats.nationalPercentile}% · 省内 ${stats.provinceRank}/${stats.provinceTotal}`} />
        <StatCard label="本月重点" value={`${monthNow} 月`} sub={MONTH_FOCUS[monthNow]} accent="emerald" />
        <StatCard label="十大工程平均进度" value={`${avgProgress}%`} sub={`红灯 ${red.length} · 黄灯 ${yellow.length}`} accent={red.length ? "rose" : "indigo"} />
        <StatCard label="待办预警" value={alerts.length} sub={alerts[0] || "暂无预警"} accent="amber" />
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Panel title="工程进度督办" desc="滞后工程需要在本月拉练会上重点过堂" right={<Link className="btn-ghost btn-sm" href={`/console/supervision?county=${countyId}`}>督办看板 →</Link>}>
          {initiatives.length === 0 && (
            <div className="mb-3 border border-amber-200 bg-amber-50 rounded-lg p-3 text-sm flex flex-wrap items-center gap-3">
              <span className="flex-1">{c.province}{c.name} 尚未初始化十大工程——初始化后即可在此跟踪进度。</span>
              <form action={initInitiativesAction}>
                <input type="hidden" name="county_id" value={countyId} />
                <SubmitButton className="btn-primary btn-sm" pendingText="初始化中…">初始化十大工程</SubmitButton>
              </form>
            </div>
          )}
          <div className="space-y-2.5">
            {initiatives.slice(0, 6).map((i) => (
              <div key={i.id} className="flex items-center gap-3">
                <Badge color={i.status === "green" ? "green" : i.status === "yellow" ? "amber" : "red"}>{i.status === "green" ? "正常" : i.status === "yellow" ? "关注" : "滞后"}</Badge>
                <div className="flex-1">
                  <div className="text-sm">{i.name}</div>
                  <div className="h-1.5 bg-slate-100 rounded-full mt-1"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${i.progress}%` }} /></div>
                </div>
                <span className="text-sm font-semibold w-10 text-right">{i.progress}%</span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="预警与提醒" desc="需要领导层协调的事项" right={<Link className="btn-ghost btn-sm" href={`/console/notifications?county=${countyId}`}>提醒中心 →</Link>}>
          {alerts.length === 0 ? <p className="text-sm text-emerald-600">✅ 当前无预警事项。</p> : (
            <ul className="text-sm space-y-2 list-disc pl-5">
              {alerts.map((a) => <li key={a}>{a}</li>)}
            </ul>
          )}
          <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500">
            决策工具： <Link className="text-indigo-600" href="/console/map/compare">对标县对比</Link> · <Link className="text-indigo-600" href={`/console/map/${countyId}`}>战略报告（3万字）</Link> · <Link className="text-indigo-600" href={`/api/report/${countyId}?mode=doc`}>下载 Word</Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}
