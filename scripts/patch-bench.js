const fs = require("fs");
const p = "src/app/console/page.tsx";
let s = fs.readFileSync(p, "utf8");
// 引入榜单数据
s = s.replace(
  'import { POLICIES } from "@/lib/data/policies";',
  'import { POLICIES } from "@/lib/data/policies";\nimport { BENCH_ENTERPRISES, BENCH_PERSONS, monthlyBench } from "@/lib/data/benchmarks";'
);

// 替换 最新工单动态 Panel → 标杆企业月榜
const entStart = s.indexOf('        <Panel title="最新工单动态"');
const entEnd = s.indexOf("</Panel>", entStart) + "</Panel>".length;
if (entStart < 0) { console.log("ENT MISS"); process.exit(1); }
const entPanel = `        <Panel title="🏆 标杆企业月榜 · 全国县域经济做得好的企业" desc={\`\${new Date().getYear() + 1900} 年 \${new Date().getMonth() + 1} 月统计 · 每月更新一次，附深度解读（样本为公开报道的县域产业带头部企业）\`}>
            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
              {monthlyBench(BENCH_ENTERPRISES).map((b) => (
                <details key={b.name} className="border border-slate-100 rounded-lg">
                  <summary className="px-3 py-2 cursor-pointer text-sm flex items-center gap-2 flex-wrap">
                    <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs flex items-center justify-center font-bold">{b.rank}</span>
                    <b>{b.name}</b>
                    <Badge color="blue">{b.province}·{b.county}</Badge>
                    <Badge color="gray">{b.field}</Badge>
                    <span className="text-xs text-slate-400 ml-auto">{b.metric}</span>
                  </summary>
                  <div className="px-4 pb-3 text-xs text-slate-600 leading-relaxed">
                    <b className="text-emerald-700">深度解读：</b>{b.insight}
                  </div>
                </details>
              ))}
            </div>
          </Panel>`;
s = s.slice(0, entStart) + entPanel + s.slice(entEnd);

// 替换 合规审计流水 Panel → 标杆人物月榜
const perStart = s.indexOf('        <Panel title="合规审计流水"');
const perEnd = s.indexOf("</Panel>", perStart) + "</Panel>".length;
if (perStart < 0) { console.log("PER MISS"); process.exit(1); }
const perPanel = `        <Panel title="🌟 标杆人物月榜 · 全国县域经济做得好的人物" desc={\`\${new Date().getYear() + 1900} 年 \${new Date().getMonth() + 1} 月统计 · 每月更新一次，附深度解读（人物信息以公开报道为准）\`}>
            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
              {monthlyBench(BENCH_PERSONS).map((b) => (
                <details key={b.name} className="border border-slate-100 rounded-lg">
                  <summary className="px-3 py-2 cursor-pointer text-sm flex items-center gap-2 flex-wrap">
                    <span className="w-6 h-6 rounded-full bg-violet-600 text-white text-xs flex items-center justify-center font-bold">{b.rank}</span>
                    <b>{b.name}</b>
                    <Badge color="blue">{b.province}·{b.county}</Badge>
                    <Badge color="gray">{b.field}</Badge>
                  </summary>
                  <div className="px-4 pb-3 text-xs text-slate-600 leading-relaxed">
                    <div className="mb-1"><b>{b.metric}</b></div>
                    <b className="text-emerald-700">深度解读：</b>{b.insight}
                  </div>
                </details>
              ))}
            </div>
          </Panel>`;
s = s.slice(0, perStart) + perPanel + s.slice(perEnd);

fs.writeFileSync(p, s);
console.log("benchmarks panels swapped");
