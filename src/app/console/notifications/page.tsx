import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader, Panel, Badge } from "@/components/ui";
import { allCounties } from "@/lib/lookups";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<any> }) {
  await requireUser();
  const sp: any = await searchParams;
  const d = db();
  const all = allCounties();
  // 县域选择：默认全部县域；选中后只显示该县相关提醒
  const countyId = Number(sp.county || 0);
  const county = countyId ? (d.prepare("SELECT id, name, province FROM counties WHERE id=?").get(countyId) as any) : null;

  const items: { icon: string; level: "high" | "mid" | "low"; text: string; href: string; link: string }[] = [];

  // 样片待验收超 3 天（按县过滤）
  const stale = d.prepare(`SELECT w.id, w.no, w.title, c.name county FROM workorders w LEFT JOIN counties c ON c.id=w.county_id
    WHERE w.status='sample_pending' AND w.updated_at < datetime('now','localtime','-3 days')
    ${county ? "AND w.county_id=?" : ""} ORDER BY w.updated_at LIMIT 10`).all(...(county ? [countyId] : [])) as any[];
  for (const w of stale) items.push({ icon: "🧾", level: "high", text: `${w.no}《${w.title}》样片待验收超过 3 天`, href: `/console/workorders/${w.id}`, link: "去验收" });

  // 工程红灯/黄灯（按县过滤）
  const reds = d.prepare(`SELECT i.name, c.name county FROM initiatives i JOIN counties c ON c.id=i.county_id
    WHERE i.status IN ('red','yellow') ${county ? "AND i.county_id=?" : ""} LIMIT 10`).all(...(county ? [countyId] : [])) as any[];
  for (const i of reds) items.push({ icon: "🚨", level: "high", text: `${i.county}「${i.name}」工程进度异常`, href: "/console/supervision?county=" + (county ? countyId : ""), link: "去督办" });

  // 续费观察期（按县过滤）
  const renew = d.prepare(`SELECT COUNT(*) c FROM orders o WHERE o.status='delivering' ${county ? "AND o.county_id=?" : ""}`).all(...(county ? [countyId] : [])) as any[];
  const dueCount = renew[0]?.c || 0;
  if (dueCount) items.push({ icon: "💰", level: "mid", text: `${dueCount} 个交付中订单进入续费观察期（签约 10 个月后启动续费谈判）`, href: "/console/finance", link: "财务台账" });

  // 线索未跟进（线索的县域为文本字段，按县名模糊匹配；未选县时全量）
  const leadName = county ? county.name.replace(/(县|市|区|旗)$/, "") : "";
  const leads = county
    ? d.prepare(`SELECT id, name, created_at FROM leads WHERE status='new' AND created_at < datetime('now','localtime','-7 days') AND county LIKE ? LIMIT 10`).all(`%${leadName}%`) as any[]
    : d.prepare(`SELECT id, name, created_at FROM leads WHERE status='new' AND created_at < datetime('now','localtime','-7 days') LIMIT 10`).all() as any[];
  for (const l of leads) items.push({ icon: "📥", level: "mid", text: `线索「${l.name}」超过 7 天未跟进`, href: "/console/leads", link: "去跟进" });

  // 样片驳回待重做（按县过滤）
  const rejected = d.prepare(`SELECT w.id, w.no FROM workorders w WHERE w.status='sample_rejected' ${county ? "AND w.county_id=?" : ""} LIMIT 10`).all(...(county ? [countyId] : [])) as any[];
  for (const w of rejected) items.push({ icon: "✂️", level: "mid", text: `${w.no} 样片被驳回，需重新生成`, href: `/console/workorders/${w.id}`, link: "去处理" });

  const levelMap = { high: "red", mid: "amber", low: "gray" } as const;
  const levelLabel = { high: "紧急", mid: "关注", low: "提示" } as const;

  return (
    <div>
      <PageHeader title="提醒中心" desc="全系统待办自动汇聚：验收超时、工程异常、续费观察、线索超期、驳回返工。">
        <form action="/console/notifications" className="flex gap-2 items-center">
          <select name="county" defaultValue={String(countyId)} className="input py-1.5 text-sm">
            <option value="">全部县域</option>
            {all.map((c) => <option key={c.id} value={c.id}>{c.province}·{c.name}</option>)}
          </select>
          <button className="btn-ghost btn-sm whitespace-nowrap">查看该县提醒</button>
        </form>
      </PageHeader>
      <Panel title={`${county ? `${county.province}${county.name} · ` : ""}待办事项（${items.length}）`} desc={county ? `当前仅显示 ${county.name} 相关提醒` : "当前显示全部县域提醒；选择县域后仅看该县内容"}>
        {items.length === 0 ? <p className="text-sm text-emerald-600 py-6 text-center">✅ {county ? `${county.name} 当前无待办提醒。` : "全部清零，无待办提醒。"}</p> : (
          <div className="space-y-2">
            {items.map((it, i) => (
              <div key={i} className="flex items-center gap-3 border border-slate-100 rounded-lg px-4 py-2.5">
                <span className="text-lg">{it.icon}</span>
                <span className="text-sm flex-1">{it.text}</span>
                <Badge color={levelMap[it.level]}>{levelLabel[it.level]}</Badge>
                <Link className="btn-ghost btn-sm" href={it.href}>{it.link}</Link>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
