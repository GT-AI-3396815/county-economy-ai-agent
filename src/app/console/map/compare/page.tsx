import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge } from "@/components/ui";
import { allCounties, resolveCountyName } from "@/lib/lookups";
import { recommendPeers } from "@/lib/county-intel";
import Link from "next/link";

export const dynamic = "force-dynamic";

// 简易雷达图（6 维）
function Radar({ series }: { series: { name: string; color: string; values: number[] }[] }) {
  const axes = ["GDP", "人口", "人均GDP", "三产占比", "评级分", "订单热度"];
  const cx = 200, cy = 190, R = 140;
  const pt = (i: number, v: number) => {
    const a = (Math.PI * 2 * i) / axes.length - Math.PI / 2;
    return `${cx + Math.cos(a) * R * v},${cy + Math.sin(a) * R * v}`;
  };
  return (
    <svg viewBox="0 0 400 380" className="w-full max-w-md mx-auto">
      {[0.25, 0.5, 0.75, 1].map((v) => (
        <polygon key={v} points={axes.map((_, i) => pt(i, v)).join(" ")} fill="none" stroke="#e2e8f0" />
      ))}
      {axes.map((a, i) => {
        const p = pt(i, 1).split(",");
        return <line key={a} x1={cx} y1={cy} x2={p[0]} y2={p[1]} stroke="#e2e8f0" />;
      })}
      {axes.map((a, i) => {
        const p = pt(i, 1.16).split(",");
        return <text key={a} x={p[0]} y={p[1]} textAnchor="middle" fontSize="12" fill="#64748b">{a}</text>;
      })}
      {series.map((s) => (
        <polygon key={s.name} points={s.values.map((v, i) => pt(i, Math.min(1, v))).join(" ")} fill={s.color + "22"} stroke={s.color} strokeWidth="2" />
      ))}
    </svg>
  );
}

export default async function ComparePage({ searchParams }: { searchParams: Promise<any> }) {
  await requireRole(["admin", "region", "finance"]);
  const sp: any = await searchParams;
  const d = db();
  const all = allCounties();

  // 参数为县名（支持 datalist 搜索选择或手输，含区划码），最多 4 个
  const picked = [sp.a, sp.b, sp.c, sp.d]
    .map((x: any) => String(x || "").trim())
    .filter(Boolean)
    .map((n) => resolveCountyName(n))
    .filter(Boolean)
    .map((row: any) => d.prepare("SELECT * FROM counties WHERE id=?").get(row.id) as any)
    .filter((p, i, arr) => p && arr.findIndex((x) => x.id === p.id) === i)
    .slice(0, 4);

  const colors = ["#2563eb", "#059669", "#d97706", "#dc2626"];
  const maxGdp = Math.max(...picked.map((p) => p.gdp_yi), 1);
  const maxPop = Math.max(...picked.map((p) => p.population_wan), 1);
  const gradeScore = (g: string) => ({ A: 1, B: 0.75, C: 0.5, D: 0.25 }[g] ?? 0.25);
  const maxPc = Math.max(...picked.map((p) => (p.population_wan ? p.gdp_yi / p.population_wan : 0)), 1);
  const series = picked.map((p, i) => ({
    name: p.name, color: colors[i],
    values: [p.gdp_yi / maxGdp, p.population_wan / maxPop, (p.population_wan ? p.gdp_yi / p.population_wan : 0) / maxPc, p.tertiary_ratio / 100, gradeScore(p.econ_grade), Math.min(1, p.order_count / 4)],
  }));

  return (
    <div>
      <PageHeader title="对标县横向对比" desc={`1836 个县域全量可选（支持县名/区划码搜索）：任选 2–4 个县域，六维雷达对比 + 指标表。`} />
      <Panel title="选择对标县（输入县名搜索，全部 1836 个可选）">
        <form action="/console/map/compare" className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
          <datalist id="county-list">
            {all.map((c) => <option key={c.id} value={c.name}>{c.province}·{c.city || c.province} · {c.name}</option>)}
          </datalist>
          {["a", "b", "c", "d"].map((k, i) => (
            <div key={k}>
              <label className="label">{["本县", "对标县 1", "对标县 2", "对标县 3"][i]}</label>
              <input name={k} defaultValue={String(sp[k] || "")} list="county-list" className="input" placeholder="输入县名/区划码" />
            </div>
          ))}
          <button className="btn-primary">开始对比</button>
        </form>
      </Panel>

      {/* 智能推荐对标县（有效性：同省同评级 + 产业相似度 + GDP 接近度） */}
      {sp.a && (() => {
        const base = resolveCountyName(String(sp.a));
        if (!base) return null;
        const baseRow = d.prepare("SELECT * FROM counties WHERE id=?").get(base.id) as any;
        if (!baseRow) return null;
        const recs = recommendPeers(baseRow, 3);
        const fill = recs.map((r) => `b=${encodeURIComponent(baseRow.name)}`).length ? `/console/map/compare?a=${encodeURIComponent(baseRow.name)}` + recs.map((r, i) => `&${["b", "c", "d"][i]}=${encodeURIComponent(r.county.name)}`).join("") : "";
        return (
          <Panel title="智能推荐对标县" desc={`按「同省同评级 + 产业相似度 + GDP 接近度」为 ${baseRow.name} 自动推荐 3 个对标县（比手选更科学）`}>
            <div className="grid md:grid-cols-3 gap-3">
              {recs.map((r) => (
                <div key={r.county.id} className="border border-slate-200 rounded-lg p-3">
                  <div className="flex items-center justify-between">
                    <b className="text-sm">{r.county.province}·{r.county.name}</b>
                    <Badge color="indigo">匹配 {r.score}</Badge>
                  </div>
                  <div className="text-xs text-slate-500 mt-1.5">GDP {Math.round(r.county.gdp_yi)} 亿 · {r.county.econ_grade} 档 · {r.county.specialties || "—"}</div>
                  <div className="mt-1.5 flex flex-wrap gap-1">{r.reasons.map((x) => <Badge key={x} color="green">{x}</Badge>)}</div>
                </div>
              ))}
            </div>
            <a className="btn-primary btn-sm mt-3 inline-flex" href={fill}>一键填入对比</a>
          </Panel>
        );
      })()}

      {picked.length >= 2 && (
        <>
          <div className="grid lg:grid-cols-2 gap-5">
            <Panel title="六维雷达对比">
              <Radar series={series} />
              <div className="flex justify-center gap-4 mt-2 text-xs">
                {series.map((s) => <span key={s.name} className="flex items-center gap-1"><span className="w-3 h-1.5 rounded" style={{ background: s.color }} />{s.name}</span>)}
              </div>
            </Panel>
            <Panel title="指标明细">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead><tr><th className="th">指标</th>{picked.map((p) => <th key={p.id} className="th">{p.name}</th>)}</tr></thead>
                  <tbody>
                    {([
                      ["区划编码", (p: any) => p.code || "—"],
                      ["GDP（亿元）", (p: any) => Math.round(p.gdp_yi)],
                      ["人口（万）", (p: any) => p.population_wan],
                      ["人均 GDP（元）", (p: any) => Math.round(p.gdp_yi / Math.max(p.population_wan, 0.1) * 10000)],
                      ["经济评级", (p: any) => `${p.econ_grade} 档`],
                      ["三产占比", (p: any) => `${p.tertiary_ratio}%`],
                      ["主导产业", (p: any) => p.specialties || "—"],
                      ["订单热度", (p: any) => p.order_count],
                    ] as [string, (p: any) => any][]).map(([label, fn]) => (
                      <tr key={label}><td className="td font-medium">{label}</td>{picked.map((p) => <td key={p.id} className="td">{fn(p)}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 text-xs text-slate-400">建议结论：GDP 领先者对标「产业强县」路径；GDP 偏低但产业独特者对标「品牌立县」路径——与战略报告三步走一致。</div>
            </Panel>
          </div>
          <div className="mt-4 flex gap-2 flex-wrap">
            {picked.map((p) => <Link key={p.id} className="btn-ghost btn-sm" href={`/console/map/${p.id}`}>查看 {p.name} 完整档案与战略报告 →</Link>)}
          </div>
        </>
      )}
      {picked.length < 2 && (
        <Panel title="提示">
          <p className="text-sm text-slate-500">请至少选择两个县域开始对比。示例：曹县（山东·汉服）vs 安溪县（福建·铁观音）vs 五常市（黑龙江·大米）。</p>
        </Panel>
      )}
    </div>
  );
}
