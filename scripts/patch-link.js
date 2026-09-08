const fs = require("fs");
// 1) opcEmployeeAction 支持问卷上下文
let a = fs.readFileSync("src/lib/actions.ts", "utf8");
if (!a.includes("问卷档案")) {
  const anchor = 'export async function opcEmployeeAction(_prev: string, formData: FormData) {\n  const u = await requireRole(["admin", "region", "opc"]);\n  const d = db();';
  const inject = anchor + '\n  // 问卷上下文：带上 survey_id 时，自动加载该商家档案并强制按痛点/需求定制\n  const sid = N(formData.get("survey_id"));\n  let surveyProfile = "";\n  let survey = null;\n  if (sid) {\n    survey = d.prepare("SELECT * FROM merchant_surveys WHERE id=?").get(sid) as any;\n    if (survey) surveyProfile = `【问卷档案（必须针对性解决）】${survey.merchant}（${survey.county_name}·${survey.industry}）｜痛点：${survey.pains}｜需求：${survey.needs}｜90天目标：${survey.goal}｜月营收：${survey.monthly_rev}｜客单：${survey.avg_ticket}｜客户来源：${survey.sources}。产出内容必须逐条回应上述痛点并服务目标。`;\n  }';
  a = a.replace(anchor, inject);
  a = a.replace(
    '  const res = await generate({\n    agent, material,\n    county: county?.name || countyName, province: county?.province || "演示省",\n    specialties: county?.specialties || "",\n    industry: S(formData.get("industry")) || "县域综合零售",',
    '  if (survey) {\n    county = survey.county_id ? (d.prepare("SELECT * FROM counties WHERE id=?").get(survey.county_id) as any) || county : county;\n  }\n  const res = await generate({\n    agent, material,\n    county: county?.name || countyName, province: county?.province || "演示省",\n    specialties: county?.specialties || "",\n    industry: survey?.industry || S(formData.get("industry")) || "县域综合零售",'
  );
  a = a.replace(
    '    merchant: S(formData.get("merchant")) || undefined,\n    extra: topic || undefined,\n  });',
    '    merchant: survey?.merchant || S(formData.get("merchant")) || undefined,\n    extra: [topic, surveyProfile].filter(Boolean).join("\\n"),\n  });'
  );
  fs.writeFileSync("src/lib/actions.ts", a);
}
console.log("action survey-aware:", a.includes("问卷档案"));

// 2) OpcAgentPanel：接收问卷上下文，自动预填 + 横幅
let c = fs.readFileSync("src/components/OpcAgentPanel.tsx", "utf8");
const compStart = c.indexOf("export function OpcAgentPanel");
const newComp = `export function OpcAgentPanel({ survey }: {
  survey?: { id: number; merchant: string; county: string; industry: string; pains: string; needs: string; goal: string } | null;
}) {
  const [out, formAction, pending] = useActionState(opcEmployeeAction, "");
  const [upOut, upAction, upPending] = useActionState(opcUploadGenerateAction, "");
  const def = { county: survey?.county || "", industry: survey?.industry || "", merchant: survey?.merchant || "" };
  return (
    <Panel
      title="🤖 5位AI员工操作台（点击即产出，成果自动存入素材库）"
      desc="按下方商家上下文定制生成；每个按钮都是真实生成动作"
    >
      {survey && (
        <div className="mb-3 border border-indigo-200 bg-indigo-50/60 rounded-lg p-3 text-xs leading-relaxed">
          <b className="text-indigo-700">当前定制商家：{survey.merchant}</b>（{survey.county} · {survey.industry}）
          <div className="mt-1">痛点：<span className="text-rose-600">{survey.pains || "未填"}</span> ｜ 需求：<span className="text-emerald-700">{survey.needs || "未填"}</span> ｜ 90天目标：{survey.goal || "未填"}</div>
          <div className="mt-1 text-slate-500">以下 10 个操作按钮将自动基于该商家的痛点与需求定制生成（无需重复填写）。</div>
        </div>
      )}
      <div className="grid md:grid-cols-2 xl:grid-cols-5 gap-3">
        {EMPLOYEES.map((e) => (
          <div key={e.key} className="border border-slate-200 rounded-lg p-3 flex flex-col gap-2">
            <div>
              <div className="text-sm font-semibold">{e.name}</div>
              <div className="text-[11px] text-slate-400">{e.title}</div>
            </div>
            {e.actions.map(([mat, label]) => (
              <form key={mat} action={formAction} className="space-y-1.5">
                <input type="hidden" name="agent" value={e.key} />
                <input type="hidden" name="material" value={mat} />
                {survey && <input type="hidden" name="survey_id" value={survey.id} />}
                {!survey && <input name="county" className="input py-1 text-xs" placeholder="县域，如：曹县" required />}
                {!survey && <input name="industry" className="input py-1 text-xs" placeholder="行业（选填）" />}
                {!survey && <input name="merchant" className="input py-1 text-xs" placeholder="商家名（选填）" />}
                <input name="topic" className="input py-1 text-xs" placeholder={survey ? "补充要求（选填）" : "主题/要求（选填）"} />
                <RunBtn tone={e.tone}>{label}</RunBtn>
              </form>
            ))}
          </div>
        ))}
      </div>
      {(pending || out) && (
        <div className="mt-4">
          {pending && <div className="text-sm text-indigo-600">AI 员工按商家痛点定制生成中…（完成后自动存入素材分库）</div>}
          {out && <pre className="whitespace-pre-wrap text-sm bg-slate-50 rounded-lg p-4 max-h-[460px] overflow-y-auto border border-slate-100">{out}</pre>}
        </div>
      )}
    </Panel>
  );
`;
c = c.slice(0, compStart) + newComp;
fs.writeFileSync("src/components/OpcAgentPanel.tsx", c);
console.log("panel survey-aware");
