import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, StatCard, Badge } from "@/components/ui";
import { syncDataVersionAction } from "@/lib/actions";
import { SubmitButton, ImportCountiesPanel } from "@/components/client";
import Link from "next/link";
import { gapStats } from "@/lib/county-intel";

export const dynamic = "force-dynamic";

export default async function DataSyncPage() {
  await requireRole(["admin", "region", "finance"]);
  const d = db();
  const meta = Object.fromEntries((d.prepare("SELECT key,value FROM meta").all() as any[]).map((r) => [r.key, r.value]));
  const counts = {
    total: (d.prepare("SELECT COUNT(*) c FROM counties").get() as any).c,
    withCode: (d.prepare("SELECT COUNT(*) c FROM counties WHERE code != ''").get() as any).c,
    withGeo: (d.prepare("SELECT COUNT(*) c FROM counties WHERE geography != '{}'").get() as any).c,
    updatedToday: (d.prepare("SELECT COUNT(*) c FROM counties WHERE updated_at LIKE ? || '%'").get(new Date().toLocaleDateString("zh-CN")) as any).c,
    fullProfile: (d.prepare("SELECT COUNT(*) c FROM counties WHERE specialties != '' AND firms != '' AND geography != '{}' AND judgment != '{}'").get() as any).c,
    ...gapStats(),
  };
  const provinces = d.prepare("SELECT province, COUNT(*) c, MAX(updated_at) latest FROM counties GROUP BY province ORDER BY c DESC").all() as any[];
  const syncLogs = d.prepare("SELECT * FROM audit_logs WHERE action LIKE '%同步%' OR action LIKE '%导入%' OR action LIKE '%县域档案%' ORDER BY id DESC LIMIT 10").all() as any[];

  return (
    <div>
      <PageHeader title="数据同步中心" desc="县域档案库实时更新机制：数据版本管理 · 一键检查更新 · CSV 批量导入最新区县经济数据 · 全量审计留痕。" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="数据版本" value={meta.data_version || "—"} sub={`更新于 ${meta.data_updated_at || "—"}`} />
        <StatCard label="建档覆盖" value={`${counts.total} / ${meta.county_target || 1836}`} sub="真实行政点位全量" accent="emerald" />
        <StatCard label="含区划编码" value={counts.withCode} accent="violet" />
        <StatCard label="今日已刷新" value={counts.updatedToday} accent="amber" />
        <Link href="/console/data-sync/gaps" className="block">
          <StatCard label="档案完整度" value={`${Math.round((counts.fullProfile / counts.total) * 100)}%`} sub={`齐备 ${counts.fullProfile} · 轻缺 ${counts.minor} · 重点缺失 ${counts.major} 县 → 点击下钻`} accent="emerald" />
        </Link>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Panel title="数据源与更新机制" desc={meta.data_source || ""}>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-2 border-b border-slate-100"><span>点位底座</span><Badge color="blue">1836 行政点位（省/市/区划码/坐标）</Badge></div>
            <div className="flex justify-between py-2 border-b border-slate-100"><span>区域引擎</span><Badge color="blue">七大区域产业/气候/文化/挑战/机遇</Badge></div>
            <div className="flex justify-between py-2 border-b border-slate-100"><span>版本管理</span><Badge color="green">{meta.data_version}（每次同步递增）</Badge></div>
            <div className="flex justify-between py-2 border-b border-slate-100"><span>审计留痕</span><Badge color="green">同步/导入全量写入审计日志</Badge></div>
          </div>
          <form action={syncDataVersionAction} className="mt-4">
            <SubmitButton pendingText="全量刷新中…">🔄 检查并同步最新数据（全量点位刷新版本与时间戳）</SubmitButton>
          </form>
        </Panel>

        <Panel title="CSV 批量导入（最新经济数据）" desc="用最新统计口径更新任意县域的 GDP/人口/物产/评级；按区划编码或县名匹配">
          <ImportCountiesPanel />
        </Panel>
      </div>

      <div className="grid lg:grid-cols-2 gap-5 mt-5">
        <Panel title="分省覆盖概览">
          <div className="max-h-72 overflow-y-auto grid grid-cols-2 gap-x-4">
            {provinces.map((p) => (
              <div key={p.province} className="flex justify-between text-sm py-1.5 border-b border-slate-50">
                <span>{p.province}</span><span className="text-xs text-slate-400">{p.c} 县 · {String(p.latest || "").slice(5, 16)}</span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="同步与导入流水">
          <div className="space-y-1.5">
            {syncLogs.map((a) => (
              <div key={a.id} className="text-xs flex gap-2 py-1 border-b border-slate-50">
                <span className="text-slate-400 shrink-0">{String(a.ts).slice(5, 16)}</span>
                <span className="font-medium">{a.username}</span><span>{a.action}</span>
                <span className="text-slate-500 truncate">{a.detail}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
