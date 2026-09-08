const fs = require("fs");
const p = "src/app/console/page.tsx";
let s = fs.readFileSync(p, "utf8");
s = s.replace(
  'import { defaultVersion, type SysVersion } from "@/lib/auth";',
  'import { defaultVersion, type SysVersion } from "@/lib/auth";\nimport { POLICIES } from "@/lib/data/policies";'
);
const startMark = '        <Panel title="五大虚拟员工 · 协同矩阵"';
const endMark = '        <Panel title="最新工单动态"';
const start = s.indexOf(startMark);
const end = s.indexOf(endMark);
if (start < 0 || end < 0 || end <= start) { console.log("ANCHOR MISS", start, end); process.exit(1); }
const newPanel = `        {version === "gov" ? (
          <Panel title="国家县域经济政策解读" desc="与政务版功能直接衔接的政策主线 · 落地机会 · 对应模块（要点供决策参考，以官方发布为准）">
            <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
              {POLICIES.map((p) => (
                <div key={p.title} className="border border-slate-100 rounded-lg p-3 hover:border-indigo-200 transition-colors">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-sm">{p.title}</b>
                    <Badge color="blue">{p.issuer}</Badge>
                    <Badge color="gray">{p.year}</Badge>
                  </div>
                  <ul className="text-xs text-slate-600 mt-1.5 space-y-0.5 list-disc pl-4">
                    {p.points.map((x) => <li key={x}>{x}</li>)}
                  </ul>
                  <div className="text-xs mt-1.5"><span className="font-medium text-emerald-700">落地机会：</span><span className="text-slate-600">{p.opportunity}</span></div>
                  <Link className="text-xs text-indigo-600 hover:underline" href={p.module.href}>→ 在{p.module.label}中落地</Link>
                </div>
              ))}
            </div>
          </Panel>
        ) : (
          <Panel title="5位AI员工 · 协同矩阵" desc="点击进入 36个行业集市，一键触发全流程方案">
            <div className="grid grid-cols-1 gap-2.5">
              {Object.entries(AGENTS).map(([k, a]) => (
                <Link key={k} href="/console/industries" className="flex items-start gap-3 p-3 rounded-lg border border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/40 transition-colors">
                  <div className={\`w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 \${AGENT_STYLES[k as keyof typeof AGENT_STYLES].chip}\`}>{a.name.slice(0, 1)}</div>
                  <div>
                    <div className="text-sm font-medium">{a.name} · {a.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{a.desc}</div>
                    <div className="mt-1 flex gap-1.5 flex-wrap">
                      {a.systems.split("、").map((sys) => <Badge key={sys} color={a.color}>{sys}</Badge>)}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </Panel>
        )}

`;
s = s.slice(0, start) + newPanel + s.slice(end);
fs.writeFileSync(p, s);
console.log("gov policy panel swapped");
