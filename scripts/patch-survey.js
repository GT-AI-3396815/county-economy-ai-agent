// 追加：商家调查问卷动作 + 数据表
const fs = require("fs");
// 1) actions.ts
let a = fs.readFileSync("src/lib/actions.ts", "utf8");
if (!a.includes("submitSurveyAction")) {
  const blk = [
    "",
    "// ============ 商家调查问卷 → 定制化方案（5位AI员工） ============",
    "export async function submitSurveyAction(_prev: string, formData: FormData) {",
    '  const u = await requireRole(["admin", "region", "opc"]);',
    "  const d = db();",
    '  const G = (k: string) => S(formData.get(k));',
    '  const pains = formData.getAll("pain").map(String).filter(Boolean);',
    '  const needs = formData.getAll("need").map(String).filter(Boolean);',
    "  const rec: any = {",
    '    county_name: G("county"), industry: G("industry"), merchant: G("merchant"),',
    '    owner: G("owner"), phone: G("phone"), years: G("years"), emp_count: G("emp_count"),',
    '    monthly_rev: G("monthly_rev"), avg_ticket: G("avg_ticket"), sources: G("sources"),',
    '    pains: pains.join("、"), needs: needs.join("、"), goal: G("goal"), extra: G("extra"),',
    "  };",
    '  if (!rec.merchant) return "❌ 请填写商家名称";',
    "  d.prepare(\"INSERT INTO merchant_surveys(county_name,industry,merchant,owner,phone,years,emp_count,monthly_rev,avg_ticket,sources,pains,needs,goal,extra,answers) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)\")",
    "    .run(rec.county_name, rec.industry, rec.merchant, rec.owner, rec.phone, rec.years, rec.emp_count, rec.monthly_rev, rec.avg_ticket, rec.sources, rec.pains, rec.needs, rec.goal, rec.extra, JSON.stringify(Object.fromEntries([...formData.entries()].filter(([k]) => !String(k).startsWith(\"$\")))));",
    '  const county = d.prepare("SELECT * FROM counties WHERE name LIKE ? LIMIT 1").get(`%${rec.county_name}%`) as any;',
    "  const profile = `商家：${rec.merchant}（${rec.county_name} · ${rec.industry}）\\n老板：${rec.owner || \"—\"}，经营 ${rec.years || \"?\"} 年，员工 ${rec.emp_count || \"?\"} 人\\n月营业额：${rec.monthly_rev || \"—\"}，客单价：${rec.avg_ticket || \"—\"}\\n客户来源：${rec.sources || \"—\"}\\n痛点：${rec.pains || \"未填\"}\\n需求：${rec.needs || \"未填\"}\\n90 天目标：${rec.goal || \"未填\"}\\n补充：${rec.extra || \"无\"}`;",
    "  const ctxBase = { county: county?.name || rec.county_name, province: county?.province || \"演示省\", specialties: county?.specialties || \"\", industry: rec.industry, merchant: rec.merchant, extra: profile };",
    "  const jobs: [string, string, string][] = [",
    '    ["brand", "diagnosis", "品牌顾问｜经营诊断与人设定位"],',
    '    ["marketing", "campaign", "营销策划｜90 天活动全案"],',
    '    ["visual", "video_script", "视觉设计｜数字人口播脚本（首周 3 条）"],',
    '    ["sales", "merchant_playbook", "销售成交｜获客作战手册（转化率版）"],',
    '    ["service", "referral", "客户服务｜复购与转介绍机制"],',
    "  ];",
    '  const parts: string[] = [`【商家调查问卷 · 定制化方案】\\n${profile}\\n（问卷已入库；以下为 5位AI员工按该商家痛点与需求定制的解决方案）`];',
    "  for (const [ag, mat, label] of jobs) {",
    "    const r = await generate({ ...ctxBase, agent: ag as any, material: mat, pains: pains.length ? pains : [\"获客成本高\"], extra: profile });",
    "    parts.push(`━━━ ${label} ━━━\\n${r.content}`);",
    "  }",
    '  const plan = parts.join("\\n\\n");',
    '  d.prepare("UPDATE merchant_surveys SET plan=? WHERE id=(SELECT MAX(id) FROM merchant_surveys)").run(plan);',
    '  audit(u, "商家问卷定制方案", rec.merchant, `痛点${pains.length}项 需求${needs.length}项 → 5员工方案已生成`);',
    '  revalidatePath("/console/opc");',
    '  revalidatePath("/console/region");',
    "  return plan;",
    "}",
  ].join("\n");
  a += blk;
  fs.writeFileSync("src/lib/actions.ts", a);
}
console.log("action:", a.includes("submitSurveyAction"));

// 2) db.ts 表
let t = fs.readFileSync("src/lib/db.ts", "utf8");
if (!t.includes("merchant_surveys")) {
  const tbl = [
    "  CREATE TABLE IF NOT EXISTS merchant_surveys(",
    "    id INTEGER PRIMARY KEY AUTOINCREMENT,",
    "    county_name TEXT, industry TEXT, merchant TEXT, owner TEXT,",
    "    phone TEXT, years TEXT, emp_count TEXT, monthly_rev TEXT,",
    "    avg_ticket TEXT, sources TEXT, pains TEXT, needs TEXT,",
    "    goal TEXT, extra TEXT, answers TEXT, plan TEXT DEFAULT '',",
    "    created_at TEXT DEFAULT (datetime('now','localtime'))",
    "  );",
  ].join("\n");
  t = t.replace("  CREATE TABLE IF NOT EXISTS county_assignments(", tbl + "\n  CREATE TABLE IF NOT EXISTS county_assignments(");
  fs.writeFileSync("src/lib/db.ts", t);
}
console.log("table:", t.includes("merchant_surveys"));
