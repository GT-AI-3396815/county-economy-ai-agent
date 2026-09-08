const fs = require("fs");
// 1) actions.ts: genPlanAction
let a = fs.readFileSync("src/lib/actions.ts", "utf8");
if (!a.includes("genPlanAction")) {
  a += `
// ============ 行业/发售系统 快速产出（降本增效 / 获客日历 / 系统工具包） ============
export async function genPlanAction(_prev: string, formData: FormData) {
  const u = await requireRole(["admin", "region", "opc"]);
  const d = db();
  const material = S(formData.get("material")) || "cost_optimizer";
  const code = S(formData.get("code"));
  const countyName = S(formData.get("county")) || "演示县";
  const county = d.prepare("SELECT * FROM counties WHERE name LIKE ? LIMIT 1").get(\`%\${countyName}%\`) as any;
  const ind = code ? (d.prepare("SELECT * FROM industries WHERE code=?").get(code) as any) : null;
  const system = S(formData.get("system"));
  const agent = material === "launch_toolkit" ? "marketing" : material === "acquisition_plan" ? "sales" : "service";
  const res = await generate({
    agent: agent as any, material,
    county: county?.name || countyName, province: county?.province || "演示省",
    specialties: county?.specialties || "",
    industry: ind?.name || "县域综合零售", keywords: ind?.keywords || "",
    pains: ind ? JSON.parse(ind.pains) : ["获客成本高", "复购率低"],
    extra: system,
  });
  audit(u, material === "launch_toolkit" ? "发售系统落地" : material, ind?.name || "通用", county?.name || countyName);
  return res.content;
}
`;
  fs.writeFileSync("src/lib/actions.ts", a);
}
console.log("genPlanAction:", a.includes("genPlanAction"));
// 2) client.tsx imports
let c = fs.readFileSync("src/components/client.tsx", "utf8");
c = c.replace(
  "import { loginAction, fullFlowAction, trackPackageAction, complianceCheckAction, testApiAction, countyReportAction, importCountiesAction } from \"@/lib/actions\";",
  "import { loginAction, fullFlowAction, trackPackageAction, complianceCheckAction, testApiAction, countyReportAction, importCountiesAction, genPlanAction } from \"@/lib/actions\";"
);
if (!c.includes("genPlanAction")) { console.log("client import MISS"); process.exit(1); }
// 3) 两个新面板
c += `

export function QuickPlanPanel({ code }: { code: string }) {
  const [out, formAction, pending] = useActionState(genPlanAction, "");
  return (
    <div>
      <form action={formAction} className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="material" value="cost_optimizer" />
        <div>
          <label className="label">所在县域</label>
          <input name="county" className="input" placeholder="留空为演示县" style={{ minWidth: 180 }} />
        </div>
        <SubmitButton className="btn-primary" pendingText="五维测算生成中…">💰 生成降本增效方案</SubmitButton>
      </form>
      <form action={formAction} className="flex flex-wrap items-end gap-3 mt-3">
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="material" value="acquisition_plan" />
        <div>
          <label className="label">所在县域</label>
          <input name="county" className="input" placeholder="留空为演示县" style={{ minWidth: 180 }} />
        </div>
        <SubmitButton className="btn-ghost" pendingText="获客日历生成中…">📈 生成 30 天获客作战日历</SubmitButton>
      </form>
      {pending && <div className="mt-3 text-sm text-indigo-600">生成中：围绕降本增效（CAC/损耗/排产/连带）与获客漏斗输出可直接执行的清单与测算…</div>}
      {out && <pre className="mt-3 whitespace-pre-wrap text-sm bg-slate-50 rounded-lg p-4 max-h-[560px] overflow-y-auto border border-slate-100">{out}</pre>}
    </div>
  );
}

export function LaunchUsePanel({ systems }: { systems: { code: string; name: string }[] }) {
  const [out, formAction, pending] = useActionState(genPlanAction, "");
  return (
    <div>
      <form action={formAction} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <input type="hidden" name="material" value="launch_toolkit" />
        <div>
          <label className="label">选择发售系统</label>
          <select name="system" className="input">
            {systems.map((s) => <option key={s.code} value={s.code + " " + s.name}>{s.code} {s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">所在县域</label>
          <input name="county" className="input" placeholder="如：曹县" />
        </div>
        <div>
          <label className="label">行业</label>
          <input name="industry" className="input" placeholder="如：火锅/母婴（留空为综合）" />
        </div>
        <SubmitButton pendingText="落地工具包生成中…">⚡ 生成落地执行工具包</SubmitButton>
      </form>
      <p className="text-xs text-slate-400 mt-2">产出：动作清单 + 30 天节奏表 + 话术物料包 + 考核 KPI + 避坑清单——把系统介绍变成能上手执行的操作手册。</p>
      {pending && <div className="mt-3 text-sm text-indigo-600">工具包生成中…</div>}
      {out && <pre className="mt-3 whitespace-pre-wrap text-sm bg-slate-50 rounded-lg p-4 max-h-[560px] overflow-y-auto border border-slate-100">{out}</pre>}
    </div>
  );
}
`;
fs.writeFileSync("src/components/client.tsx", c);
console.log("client panels added");
