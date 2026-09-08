const fs = require("fs");
// 1) genPlanAction 增加商家画像字段
let a = fs.readFileSync("src/lib/actions.ts", "utf8");
const anchor = "  const system = S(formData.get(\"system\"));";
if (!a.includes(anchor)) { console.log("action anchor MISS"); process.exit(1); }
const inject = [
  "  const system = S(formData.get(\"system\"));",
  "  const merchantName = S(formData.get(\"merchant\"));",
  "  const owner = S(formData.get(\"owner\"));",
  "  const ticket = S(formData.get(\"ticket\"));",
  "  const rev = S(formData.get(\"rev\"));",
  "  const goal = S(formData.get(\"goal\"));",
  "  const pains = formData.getAll(\"pain\").map(String);",
  "  const profile = [merchantName && (\"商家：\" + merchantName), owner && (\"老板：\" + owner), ticket && (\"客单价：\" + ticket), rev && (\"月营收：\" + rev), pains.length && (\"痛点：\" + pains.join(\"、\")), goal && (\"90天目标：\" + goal)].filter(Boolean).join(\"；\");",
].join("\n");
a = a.replace(anchor, inject);
// extra 注入画像
a = a.replace(
  '  const extra = S(formData.get("extra"));',
  '  const extra = [S(formData.get("extra")), profile].filter(Boolean).join("\\n");'
);
// merchant 用新变量
a = a.replace('  const res = await generate({ agent, material, county: county?.name || countyName, province: county?.province || "演示省", specialties: county?.specialties || "", industry: effIndustry, keywords: "", pains: survey?.pains ? survey.pains.split("、") : ["获客成本高", "信任建立难", "复购率低"], merchant: effMerchant, extra });',
  '  const res = await generate({ agent, material, county: county?.name || countyName, province: county?.province || "演示省", specialties: county?.specialties || "", industry: effIndustry, keywords: "", pains: (survey?.pains ? String(survey.pains).split("、") : (pains.length ? pains : ["获客成本高", "信任建立难", "复购率低"])), merchant: effMerchant || merchantName || undefined, extra });'
);
fs.writeFileSync("src/lib/actions.ts", a);
console.log("action enriched");

// 2) QuickPlanPanel 升级为完整商家输入
let c = fs.readFileSync("src/components/client.tsx", "utf8");
const qs = c.indexOf("export function QuickPlanPanel");
const qe = c.indexOf("export function LaunchUsePanel");
if (qs < 0 || qe < 0) { console.log("QP MISS"); process.exit(1); }
const L = [
  'export function QuickPlanPanel({ code }: { code: string }) {',
  '  const [out, formAction, pending] = useActionState(genPlanAction, "");',
  '  const wc = out ? out.replace(/\\s/g, "").length : 0;',
  '  return (',
  '    <div>',
  '      <div className="grid md:grid-cols-3 gap-2 mb-2">',
  '        <input name="merchant" form="qp" className="input py-1.5 text-xs" placeholder="商家名称 *（如：曹县汉服体验馆）" required />',
  '        <input name="owner" form="qp" className="input py-1.5 text-xs" placeholder="老板姓名" />',
  '        <input name="county" form="qp" className="input py-1.5 text-xs" placeholder="所在县域 *（如：曹县）" required />',
  '        <input name="ticket" form="qp" className="input py-1.5 text-xs" placeholder="客单价（如：199 元）" />',
  '        <input name="rev" form="qp" className="input py-1.5 text-xs" placeholder="月营收区间（如：6-8 万）" />',
  '        <input name="goal" form="qp" className="input py-1.5 text-xs" placeholder="90 天目标（如：营业额+40%）" />',
  '      </div>',
  '      <div className="flex flex-wrap gap-1.5 mb-2">',
  '        {["客流少", "获客成本高", "复购低", "利润薄", "不会拍视频", "同行价格战"].map((p) => (',
  '          <label key={p} className="flex items-center gap-1 text-xs bg-slate-50 rounded px-2 py-1 cursor-pointer">',
  '            <input type="checkbox" name="pain" value={p} form="qp" />{p}',
  '          </label>',
  '        ))}',
  '      </div>',
  '      <form id="qp" action={formAction}>',
  '        <input type="hidden" name="code" value={code} />',
  '        <div className="flex flex-wrap items-end gap-3">',
  '          <div>',
  '            <label className="label">选择产出</label>',
  '            <select name="material" className="input py-1.5 text-xs">',
  '              <option value="cost_optimizer">💰 降本增效方案（五维测算）</option>',
  '              <option value="acquisition_plan">📈 30 天获客作战日历</option>',
  '              <option value="merchant_playbook">📘 获客作战手册（转化率版）</option>',
  '            </select>',
  '          </div>',
  '          <SubmitButton pendingText="按商家档案定制生成中…">⚡ 生成定制产出</SubmitButton>',
  '        </div>',
  '      </form>',
  '      {pending && <div className="mt-3 text-sm text-indigo-600">正在结合商家档案定制生成…</div>}',
  '      {out && (',
  '        <div className="mt-3">',
  '          <div className="flex items-center gap-2 mb-2">',
  '            <span className="badge bg-emerald-50 text-emerald-700">{wc.toLocaleString()} 字</span>',
  '            <span className="badge bg-indigo-50 text-indigo-700">已按商家画像定制</span>',
  '          </div>',
  '          <pre className="whitespace-pre-wrap text-sm bg-slate-50 rounded-lg p-4 max-h-[560px] overflow-y-auto border border-slate-100">{out}</pre>',
  '        </div>',
  '      )}',
  '    </div>',
  '  );',
  '}',
  '',
].join("\n");
c = c.slice(0, qs) + L + c.slice(qe);
fs.writeFileSync("src/components/client.tsx", c);
console.log("QuickPlanPanel upgraded");
