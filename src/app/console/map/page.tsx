import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, StatCard } from "@/components/ui";
import ChinaMap, { type MapPoint } from "@/components/ChinaMap";
import chinaMap from "@/lib/data/china-map.json";
import { syncDataVersionAction } from "@/lib/actions";
import { SubmitButton } from "@/components/client";
import Link from "next/link";

export const dynamic = "force-dynamic";

const PROV_NAMES = (chinaMap as any).provinces.map((p: any) => p.name) as string[];
const norm = (p: string) => p.replace(/(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/, "");

export default async function MapPage({ searchParams }: { searchParams: Promise<any> }) {
  await requireRole(["admin", "finance", "region"]);
  const sp: any = await searchParams;
  const d = db();

  const prov = sp.province ? norm(String(sp.province)) : "";
  const city = sp.city || "";
  const grade = sp.grade || "";
  const kw = (sp.kw || "").trim();
  const gdpMin = Number(sp.gdpMin || 0);
  const status = sp.status || "";

  let where = "1=1"; const args: any[] = [];
  if (prov) { where += " AND province=?"; args.push(prov); }
  if (city) { where += " AND city=?"; args.push(city); }
  if (grade) { where += " AND econ_grade=?"; args.push(grade); }
  if (kw) { where += " AND (name LIKE ? OR specialties LIKE ? OR firms LIKE ? OR tourism LIKE ? OR code LIKE ?)"; args.push(`%${kw}%`, `%${kw}%`, `%${kw}%`, `%${kw}%`, `%${kw}%`); }
  if (gdpMin) { where += " AND gdp_yi >= ?"; args.push(gdpMin); }
  if (status === "covered") { where += " AND order_count > 0"; }
  if (status === "key") { where += " AND econ_grade IN ('A','B')"; }

  const counties = d.prepare(`SELECT id,name,province,city,population_wan,gdp_yi,econ_grade,specialties,order_count,code,region,updated_at FROM counties WHERE ${where} ORDER BY gdp_yi DESC LIMIT 200`).all(...args) as any[];
  const total = (d.prepare(`SELECT COUNT(*) c FROM counties WHERE ${where}`).get(...args) as any).c;
  const allCount = (d.prepare("SELECT COUNT(*) c FROM counties").get() as any).c;
  const meta = Object.fromEntries((d.prepare("SELECT key,value FROM meta").all() as any[]).map((r) => [r.key, r.value]));
  const cityList = prov
    ? (d.prepare("SELECT DISTINCT city FROM counties WHERE province=? AND city IS NOT NULL AND city != '' ORDER BY city").all(prov) as any[]).map((r) => r.city)
    : [];
  const provIndex = new Map(PROV_NAMES.map((n, i) => [norm(n), i]));

  // 地图点位：1836 全量；筛选命中的点位按热度着色
  const matchedIds = new Set(counties.map((c) => c.id));
  const govCounties = new Set((d.prepare("SELECT DISTINCT county_id FROM gov_projects").all() as any[]).map((r) => r.county_id));
  const points: MapPoint[] = (d.prepare("SELECT id,name,real_x,real_y,province,order_count,gdp_yi,econ_grade FROM counties WHERE real_x > 0").all() as any[]).map((c: any) => {
    const h = govCounties.has(c.id) ? 3 : matchedIds.has(c.id) ? (c.order_count > 0 ? 2 : c.econ_grade === "A" || c.econ_grade === "B" ? 1 : 0) : 0;
    return { id: c.id, name: c.name, x: c.real_x, y: c.real_y, p: provIndex.get(norm(c.province)) ?? provIndex.get(c.province) ?? 0, h };
  });

  return (
    <div>
      <PageHeader title="① 总部全国县域地图战略系统" desc="真实中国行政版图 · 1836 个县域经济点位全量建档 · 按产业 / GDP / 物产 / 覆盖状态筛选；点击点位进入县域档案与 16 章节战略报告。">
        <span className="badge bg-slate-100 text-slate-600">数据版本 {meta.data_version} · 更新于 {meta.data_updated_at} · {allCount}/1836</span>
        <form action={syncDataVersionAction} className="inline">
          <SubmitButton className="btn-ghost btn-sm" pendingText="同步中…">🔄 检查数据更新</SubmitButton>
        </form>
        <Link className="btn-ghost btn-sm" href="/console/data-sync">数据同步中心</Link>
        <a className="btn-ghost btn-sm" href="/api/export/counties">导出 CSV</a>
      </PageHeader>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-5">
        <StatCard label="全量建档县域" value={`${allCount} / 1836`} sub="真实行政点位 · 全覆盖" />
        <StatCard label="A/B 档县域" value={(d.prepare("SELECT COUNT(*) c FROM counties WHERE econ_grade IN ('A','B')").get() as any).c} accent="emerald" />
        <StatCard label="有订单覆盖县域" value={(d.prepare("SELECT COUNT(*) c FROM counties WHERE order_count > 0").get() as any).c} accent="amber" />
        <StatCard label="政企项目县域" value={govCounties.size} accent="violet" />
        <StatCard label="当前筛选命中" value={total} accent="rose" />
      </div>

      <div className="grid xl:grid-cols-4 gap-5 mb-5">
        <div className="xl:col-span-3">
          <ChinaMap provinces={(chinaMap as any).provinces} points={points} activeProvince={prov || undefined} />
        </div>
        <Panel title="筛选条件" desc="省 → 市 级联 · 产业 / GDP / 覆盖状态">
          <form className="grid grid-cols-2 gap-3" action="/console/map">
            <div className="col-span-2">
              <label className="label">关键词（县域/物产/企业/景区/区划码）</label>
              <input name="kw" defaultValue={kw} className="input" placeholder="如：汉服、龙虾、500229" />
            </div>
            <div>
              <label className="label">省份</label>
              <select name="province" defaultValue={prov} className="input">
                <option value="">全部</option>
                {PROV_NAMES.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label className="label">城市（选省后可选）</label>
              <select name="city" defaultValue={city} className="input" disabled={!prov}>
                <option value="">全部</option>
                {cityList.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label">经济评级</label>
              <select name="grade" defaultValue={grade} className="input">
                <option value="">全部</option>
                {["A", "B", "C", "D"].map((g) => <option key={g} value={g}>{g} 档</option>)}
              </select>
            </div>
            <div>
              <label className="label">覆盖状态</label>
              <select name="status" defaultValue={status} className="input">
                <option value="">全部点位</option>
                <option value="covered">已有订单</option>
                <option value="key">重点县域(A/B)</option>
              </select>
            </div>
            <div>
              <label className="label">GDP ≥（亿元）</label>
              <input name="gdpMin" type="number" defaultValue={gdpMin || ""} className="input" placeholder="300" />
            </div>
            <div className="flex items-end">
              <button className="btn-primary w-full justify-center">筛选</button>
            </div>
            <div className="col-span-2 flex flex-wrap gap-1.5">
              {["汉服", "小龙虾", "紫砂", "白茶", "大蒜", "花木", "家电", "袜业", "陶瓷"].map((t) => (
                <Link key={t} href={`/console/map?kw=${encodeURIComponent(t)}`} className="badge bg-indigo-50 text-indigo-700 hover:bg-indigo-100">{t}</Link>
              ))}
            </div>
          </form>
        </Panel>
      </div>

      <Panel title={`县域点位列表（${total} 个匹配 · 显示前 ${counties.length}）`} desc="点击县名进入县域档案：基础信息 / 产业资源 / 城市配套 / 文旅资源 / 地理自然 / 政企资源 / 产业研判">
        <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
          <table className="w-full">
            <thead className="sticky top-0 bg-white"><tr><th className="th">县域</th><th className="th">区划码</th><th className="th">省市</th><th className="th">GDP(亿)</th><th className="th">人口(万)</th><th className="th">评级</th><th className="th">物产/产业</th><th className="th">订单</th><th className="th">数据更新</th></tr></thead>
            <tbody>
              {counties.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="td font-medium"><Link className="text-indigo-600 hover:underline" href={`/console/map/${c.id}`}>{c.name}</Link></td>
                  <td className="td font-mono text-xs text-slate-400">{c.code}</td>
                  <td className="td">{c.province} · {c.city || "—"}</td>
                  <td className="td">{Math.round(c.gdp_yi)}</td>
                  <td className="td">{c.population_wan}</td>
                  <td className="td"><Badge color={c.econ_grade === "A" ? "green" : c.econ_grade === "B" ? "blue" : c.econ_grade === "C" ? "amber" : "gray"}>{c.econ_grade} 档</Badge></td>
                  <td className="td max-w-xs truncate">{c.specialties || "—"}</td>
                  <td className="td">{c.order_count}</td>
                  <td className="td text-xs text-slate-400">{c.updated_at ? String(c.updated_at).slice(0, 16) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
