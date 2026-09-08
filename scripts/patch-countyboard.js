const fs = require("fs");
const p = "src/app/console/page.tsx";
let s = fs.readFileSync(p, "utf8");
// 引入县域榜与案例数据源（服务端查询在组件内做不了——该页是 server 组件，可直接 db）
s = s.replace('import Link from "next/link";', 'import Link from "next/link";\nimport { db } from "@/lib/db";');
// 注入查询
s = s.replace("  const recentAudit = d.prepare", '  const topCounties = d.prepare("SELECT id,name,province,specialties,gdp_yi,econ_grade FROM counties ORDER BY gdp_yi DESC LIMIT 6").all() as any[];\n  const topCases = d.prepare("SELECT * FROM case_studies ORDER BY id DESC LIMIT 6").all() as any[];\n  const recentAudit = d.prepare');
// 1) 标杆企业月榜 → 标杆县域城市月榜
const eStart = s.indexOf('        <Panel title="🏆 标杆企业月榜');
const eEnd = s.indexOf("</Panel>", eStart) + "</Panel>".length;
if (eStart < 0) { console.log("ENT MISS"); process.exit(1); }
const countyPanel = [
  '        <Panel title="🏆 做得好的县域城市月榜" desc="按档案库 GDP 与产业集聚度排序，每月更新（点击可查看完整档案与对标）">',
  '          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">',
  '            {topCounties.map((b, i) => (',
  '              <Link key={b.id} href={`/console/map/${b.id}`} className="block border border-slate-100 rounded-lg p-3 hover:border-indigo-200">',
  '                <div className="flex items-center gap-2 flex-wrap">',
  '                  <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs flex items-center justify-center font-bold">{i + 1}</span>',
  '                  <b className="text-sm">{b.province}·{b.name}</b>',
  '                  <Badge color="blue">{b.econ_grade} 档</Badge>',
  '                  <span className="text-xs text-slate-400 ml-auto">GDP {Math.round(b.gdp_yi)} 亿</span>',
  '                </div>',
  '                <div className="text-xs text-slate-500 mt-1">产业：{b.specialties || "—"}——县域启示：单品集聚 + 公共品牌 + 内容中台，是所有标杆县的共同路径。</div>',
  '              </Link>',
  '            ))}',
  '          </div>',
  '        </Panel>',
].join("\n");
s = s.slice(0, eStart) + countyPanel + s.slice(eEnd);
// 2) 标杆人物月榜 → 标杆案例深度解读
const pStart = s.indexOf('        <Panel title="🌟 标杆人物月榜');
const pEnd = s.indexOf("</Panel>", pStart) + "</Panel>".length;
if (pStart < 0) { console.log("PER MISS"); process.exit(1); }
const casePanel = [
  '        <Panel title="🌟 做得好的标杆案例 · 深度解读" desc="全国县域标杆案例每月精选，拆解可复制打法">',
  '          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">',
  '            {topCases.map((b) => (',
  '              <details key={b.id} className="border border-slate-100 rounded-lg">',
  '                <summary className="px-3 py-2 cursor-pointer text-sm flex items-center gap-2 flex-wrap">',
  '                  <b>{b.county} · {b.title}</b>',
  '                  <Badge color="green">{b.province}</Badge>',
  '                </summary>',
  '                <div className="px-4 pb-3 text-xs text-slate-600 leading-relaxed">',
  '                  <b className="text-emerald-700">打法拆解：</b>{b.playbook}',
  '                  <div className="mt-1.5"><b className="text-indigo-700">核心指标：</b>{b.metrics}</div>',
  '                </div>',
  '              </details>',
  '            ))}',
  '          </div>',
  '        </Panel>',
].join("\n");
s = s.slice(0, pStart) + casePanel + s.slice(pEnd);
fs.writeFileSync(p, s);
console.log("home panels swapped to county/case boards");
