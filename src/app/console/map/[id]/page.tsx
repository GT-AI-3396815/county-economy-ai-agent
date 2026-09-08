import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, Crumbs, StatCard } from "@/components/ui";
import { CountyReportPanel, SubmitButton } from "@/components/client";
import { saveCountyAction, saveLeaderAction, saveGovWebsiteAction } from "@/lib/actions";
import { govLinks, getLeaders } from "@/lib/gov-link";
import { AGENTS } from "@/lib/types";
import Link from "next/link";

export const dynamic = "force-dynamic";

const TABS = [
  ["basic", "基础信息"], ["industry", "产业资源"], ["city", "城市配套"], ["tourism", "文旅资源"],
  ["geography", "地理自然"], ["government", "政企资源"], ["judgment", "产业研判"], ["edit", "档案编辑"],
] as const;

export default async function CountyDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<any> }) {
  await requireRole(["admin", "finance", "region"]);
  const { id } = await params;
  const sp: any = await searchParams;
  const tab = (sp.tab || "basic") as string;
  const d = db();
  const c = d.prepare("SELECT * FROM counties WHERE id=?").get(Number(id)) as any;
  if (!c) return <div className="text-slate-500">县域不存在</div>;
  const merchants = d.prepare("SELECT * FROM merchants WHERE county_id=?").all(c.id) as any[];
  const gov = d.prepare("SELECT * FROM gov_projects WHERE county_id=?").all(c.id) as any[];
  const orders = d.prepare("SELECT * FROM orders WHERE county_id=?").all(c.id) as any[];
  const industries = d.prepare("SELECT * FROM industries").all() as any[];
  const specs = (c.specialties || "").split(/[,,、]/).filter(Boolean);
  const cityStats = JSON.parse(c.city_stats || "{}");
  const geography = JSON.parse(c.geography || "{}");
  const govInfo = JSON.parse(c.gov || "{}");
  const judgment = JSON.parse(c.judgment || "{}");
  const leaders = getLeaders(c.id);
  const links = govLinks(c);

  return (
    <div>
      <Crumbs items={[{ href: "/console/map", label: "县域地图" }, { label: `${c.name} 档案` }]} />
      <PageHeader title={`${c.province} · ${c.name}（${c.city || c.province}）`} desc={`县域经济点位 #${c.id} · 区划编码 ${c.code || "—"} · ${c.region || "华中"}区域 · 数据版本 ${c.data_version || "v2026Q3"} · 更新于 ${c.updated_at ? String(c.updated_at).slice(0, 16) : "—"}`}>
        <Link className="btn-ghost" href="/console/industries">去 36个行业集市拓客</Link>
      </PageHeader>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-5">
        <StatCard label="GDP" value={`${Math.round(c.gdp_yi)} 亿`} sub={`${c.econ_grade} 档县域`} />
        <StatCard label="常住人口" value={`${c.population_wan} 万`} accent="emerald" />
        <StatCard label="三产占比" value={`${c.tertiary_ratio}%`} accent="amber" />
        <StatCard label="在库商家 / 政企" value={`${merchants.length} / ${gov.length}`} accent="violet" />
        <StatCard label="累计订单" value={orders.length} accent="rose" />
      </div>

      <div className="flex flex-wrap gap-1.5 mb-4">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/console/map/${c.id}?tab=${k}`} className={`badge px-3 py-1.5 ${tab === k ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-600 hover:border-indigo-300"}`}>{label}</Link>
        ))}
      </div>

      {tab === "basic" && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Panel title="基础信息">
            <dl className="text-sm grid grid-cols-2 gap-3">
              <div><dt className="label">区划编码</dt><dd className="font-mono">{c.code || "—"}</dd></div>
              <div><dt className="label">所属区域</dt><dd>{c.region || "—"}</dd></div>
              <div><dt className="label">人口</dt><dd>{c.population_wan} 万</dd></div>
              <div><dt className="label">GDP</dt><dd>{Math.round(c.gdp_yi)} 亿</dd></div>
              <div><dt className="label">经济水平</dt><dd><Badge color={c.econ_grade === "A" ? "green" : c.econ_grade === "B" ? "blue" : c.econ_grade === "C" ? "amber" : "gray"}>{c.econ_grade} 档</Badge></dd></div>
              <div><dt className="label">三产占比</dt><dd>{c.tertiary_ratio}%</dd></div>
            </dl>
            <div className="mt-4">
              <div className="label">产业结构</div>
              <div className="text-sm bg-slate-50 rounded-lg p-3">{c.structure || "—"}</div>
            </div>
          </Panel>
          <Panel title="产业资源速览" desc="完整内容见「产业资源」页签">
            <div className="flex flex-wrap gap-1.5 mb-3">{specs.map((s: string) => <Badge key={s} color="indigo">{s}</Badge>)}</div>
            <dl className="text-sm space-y-2">
              <div><dt className="label">非遗</dt><dd>{c.intangible || "—"}</dd></div>
              <div><dt className="label">龙头企业</dt><dd>{c.firms || "—"}</dd></div>
            </dl>
          </Panel>
        </div>
      )}

      {tab === "industry" && (
        <Panel title="产业资源（土特产 / 非遗 / 龙头企业）">
          <div className="grid md:grid-cols-3 gap-4">
            <div><div className="label">土特产 / 主导产业</div><div className="flex flex-wrap gap-1.5">{specs.map((s: string) => <Badge key={s} color="indigo">{s}</Badge>)}</div></div>
            <div><div className="label">非遗项目</div><p className="text-sm">{c.intangible || "暂无登记"}</p></div>
            <div><div className="label">龙头企业</div><p className="text-sm">{c.firms || "—"}</p></div>
          </div>
        </Panel>
      )}

      {tab === "city" && (
        <Panel title="城市配套" desc="商圈 / 学校 / 医院 / 房产均价 / 土地供应">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
            {[["商圈", cityStats.malls, "个"], ["学校", cityStats.schools, "所"], ["医院", cityStats.hospitals, "家"]].map(([k, v, u]) => (
              <div key={k as string} className="bg-slate-50 rounded-lg p-3 text-center"><div className="text-xs text-slate-500">{k}</div><div className="text-xl font-bold">{v as any}</div><div className="text-xs text-slate-400">{u as string}</div></div>
            ))}
            <div className="bg-slate-50 rounded-lg p-3 text-center"><div className="text-xs text-slate-500">房产均价</div><div className="text-sm font-bold mt-1">{cityStats.housePrice || "—"}</div></div>
            <div className="bg-slate-50 rounded-lg p-3 text-center"><div className="text-xs text-slate-500">土地供应</div><div className="text-sm font-bold mt-1">{cityStats.landSupply || "—"}</div></div>
          </div>
          <p className="text-sm text-slate-600">{c.supporting}</p>
        </Panel>
      )}

      {tab === "tourism" && (
        <Panel title="文旅资源">
          <div className="label">景区景点</div>
          <div className="flex flex-wrap gap-1.5 mb-3">{(c.tourism || "").split(/[,,、]/).filter(Boolean).map((s: string) => <Badge key={s} color="green">{s}</Badge>)}</div>
          <div className="label">人文特色</div>
          <p className="text-sm">{c.culture || "—"}</p>
        </Panel>
      )}

      {tab === "geography" && (
        <Panel title="地理自然">
          <dl className="text-sm grid grid-cols-2 gap-3">
            <div><dt className="label">气候</dt><dd>{geography.climate || "—"}</dd></div>
            <div><dt className="label">地形</dt><dd>{geography.terrain || "—"}</dd></div>
            <div><dt className="label">年均温</dt><dd>{geography.avgTemp || "—"}</dd></div>
            <div><dt className="label">灾害风险等级</dt><dd>{geography.disasterLevel || "—"}</dd></div>
          </dl>
        </Panel>
      )}

      {tab === "government" && (
        <>
        <Panel title="领导班子实名登记（官网核实后录入）" desc="登记后自动进入战略报告第十六章；未登记岗位在报告中显示一键跳转官网查询链接">
          <div className="flex flex-wrap gap-2 mb-3">
            <a className="btn-ghost btn-sm" href={links.official || links.search} target="_blank" rel="noreferrer">🏛️ {links.official ? "打开政府官网" : "搜索引擎核实现任领导"}</a>
            {leaders.length > 0 && <span className="badge bg-emerald-50 text-emerald-700">已登记 {leaders.length} 个岗位</span>}
          </div>
          <form action={saveLeaderAction} className="flex flex-wrap gap-2 items-end mb-3">
            <input type="hidden" name="county_id" value={c.id} />
            <div><label className="label">岗位</label>
              <select name="position" className="input w-44">
                {["县委书记", "县长", "县委副书记", "常务副县长", "分管农业副县长", "分管工业副县长", "分管文旅副县长", "发展和改革局局长", "农业农村局局长", "商务局局长", "文化和旅游局局长", "市场监督管理局局长", "融媒体中心主任"].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div><label className="label">姓名（以官网公示为准）</label><input name="name" className="input w-36" required /></div>
            <SubmitButton className="btn-ghost">登记 / 更新</SubmitButton>
          </form>
          {leaders.length > 0 && (
            <div className="text-sm space-y-1 mb-4">
              {leaders.map((l: any) => <div key={l.id} className="flex gap-2 border-b border-slate-50 py-1"><span className="text-slate-500 w-40">{l.position}</span><b>{l.name}</b><span className="text-xs text-slate-400">{l.source} · {String(l.updated_at).slice(0, 10)}</span></div>)}
            </div>
          )}
          <form action={saveGovWebsiteAction} className="flex gap-2 items-end">
            <input type="hidden" name="county_id" value={c.id} />
            <div className="flex-1"><label className="label">政府官网地址（选填，登记后报告直连官网）</label><input name="gov_website" defaultValue={c.gov_website} className="input" placeholder="如 https://www.xxx.gov.cn" /></div>
            <SubmitButton className="btn-ghost">保存官网</SubmitButton>
          </form>
        </Panel>
        <Panel title="政企资源（现任班子 / 政策 / 龙头）">
          <div className="grid md:grid-cols-3 gap-4">
            <div><div className="label">政府班子（口径示例）</div><ul className="text-sm list-disc pl-5">{(govInfo.leaders || []).map((l: string) => <li key={l}>{l}</li>)}</ul></div>
            <div><div className="label">在推政策</div><ul className="text-sm list-disc pl-5">{(govInfo.policies || []).map((l: string) => <li key={l}>{l}</li>)}</ul></div>
            <div><div className="label">辖区政企台账</div>
              {merchants.length + gov.length === 0 ? <p className="text-sm text-slate-400">暂无签约记录</p> : (
                <ul className="text-sm space-y-1">{gov.map((g: any) => <li key={"g" + g.id}>🏛️ {g.name}</li>)}{merchants.slice(0, 5).map((m: any) => <li key={"m" + m.id}>🏪 {m.name}（{industries.find((i) => i.code === m.industry_code)?.name || m.industry_code}）</li>)}</ul>
              )}
            </div>
          </div>
        </Panel>
        </>
      )}

      {tab === "judgment" && (
        <div className="space-y-5">
          <div className="grid md:grid-cols-3 gap-5">
            <Panel title="优势 Strengths"><ul className="text-sm list-disc pl-5 space-y-1.5">{(judgment.strengths || []).map((x: string) => <li key={x}>{x}</li>)}</ul></Panel>
            <Panel title="短板 Weaknesses"><ul className="text-sm list-disc pl-5 space-y-1.5">{(judgment.weaknesses || []).map((x: string) => <li key={x}>{x}</li>)}</ul></Panel>
            <Panel title="机遇 Opportunity"><p className="text-sm leading-relaxed">{judgment.opportunity || "—"}</p></Panel>
          </div>
          <Panel title="综合研判结论" desc="五大员工协同研判（原档案口径）">
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap bg-slate-50 rounded-lg p-3">{c.analysis}</p>
          </Panel>
        </div>
      )}

      {tab === "edit" && (
        <Panel title="档案编辑（区县运营/总部）" desc="单点维护；批量更新请使用「数据同步中心」的 CSV 批量导入">
          <form action={saveCountyAction} className="grid grid-cols-2 gap-3">
            <input type="hidden" name="id" value={c.id} />
            <div className="col-span-2"><label className="label">物产/产业（逗号分隔）</label><input name="specialties" defaultValue={c.specialties} className="input" /></div>
            <div className="col-span-2"><label className="label">城市配套</label><input name="supporting" defaultValue={c.supporting} className="input" /></div>
            <div className="col-span-2"><label className="label">政企产业研判</label><textarea name="analysis" defaultValue={c.analysis} className="input" rows={4} /></div>
            <div className="col-span-2"><SubmitButton>保存档案</SubmitButton></div>
          </form>
        </Panel>
      )}

      <Panel title="县域战略发展报告（专业版 · ≥3万字）" desc="实时计算 1836 库竞争力坐标（全国/省内排名与分位）+ SWOT 矩阵与五力研判 + 领导班子架构与对接图谱 + 产业打法库 + 项目库/资金测算/KPI/风险矩阵 + 12 个月行动日历；支持 Word / PDF（专业排版：封面·目录·A4 分页）/ Markdown 三格式下载">
        <CountyReportPanel id={c.id} name={c.name} dataVersion={c.data_version} updatedAt={c.updated_at} />
      </Panel>

      <Panel title="为 5位AI员工做县域定制" desc="回到行业集市选择行业即可一键生成全流程方案">
        <div className="space-y-2">
          {Object.entries(AGENTS).map(([k, a]) => (
            <div key={k} className="text-sm flex gap-2 items-start"><Badge color={a.color}>{a.name}</Badge><span className="text-slate-500">{a.systems}</span></div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
