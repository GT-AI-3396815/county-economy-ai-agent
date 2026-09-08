const fs = require("fs");
// 1) actions.ts: initInitiativesAction
let a = fs.readFileSync("src/lib/actions.ts", "utf8");
if (!a.includes("initInitiativesAction")) {
  a += `
// ============ 初始化县域十大工程 ============
const TEN_PROJECTS: [string, string][] = [
  ["公共品牌建设工程", "品牌专班"], ["县域内容中台工程", "融媒体/商务局"], ["标准基地建设工程", "农业农村局"],
  ["精深加工跃升工程", "工信局"], ["冷链物流贯通工程", "发改局/供销社"], ["电商矩阵培育工程", "商务局"],
  ["文旅节庆引爆工程", "文旅局"], ["数字基建覆盖工程", "大数据局"], ["金融活水滴灌工程", "金融办"], ["人才雁归工程", "组织部/人社局"],
];
export async function initInitiativesAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const countyId = N(formData.get("county_id"));
  const d = db();
  const have = (d.prepare("SELECT COUNT(*) c FROM initiatives WHERE county_id=?").get(countyId) as any).c;
  if (have > 0) return;
  const county = d.prepare("SELECT name FROM counties WHERE id=?").get(countyId) as any;
  const ins = d.prepare("INSERT INTO initiatives(county_id,name,owner,progress,status,target_date) VALUES (?,?,?,?, 'green', ?)");
  for (const [n, o] of TEN_PROJECTS) ins.run(countyId, n, o, 0, "2026-12-31");
  audit(u, "初始化十大工程", county?.name || String(countyId), "10 项工程进度归零，待责任部门分解节点");
  revalidatePath("/console/supervision");
  revalidatePath("/console/leader");
}
`;
  fs.writeFileSync("src/lib/actions.ts", a);
}
console.log("init action added:", a.includes("initInitiativesAction"));

// 2) leader page: 无工程县提示 + 内联初始化
let l = fs.readFileSync("src/app/console/leader/page.tsx", "utf8");
if (!l.includes("initInitiativesAction")) {
  l = l.replace(
    'import { ensureSeedExtras } from "@/lib/seed-extras";',
    'import { ensureSeedExtras } from "@/lib/seed-extras";\nimport { initInitiativesAction } from "@/lib/actions";\nimport { SubmitButton } from "@/components/client";'
  );
  const anchor = `          <div className="space-y-2.5">
            {initiatives.slice(0, 6).map((i) => (`;
  const inject = `          {initiatives.length === 0 && (
            <div className="mb-3 border border-amber-200 bg-amber-50 rounded-lg p-3 text-sm flex flex-wrap items-center gap-3">
              <span className="flex-1">{c.province}{c.name} 尚未初始化十大工程——初始化后即可在此跟踪进度。</span>
              <form action={initInitiativesAction}>
                <input type="hidden" name="county_id" value={countyId} />
                <SubmitButton className="btn-primary btn-sm" pendingText="初始化中…">初始化十大工程</SubmitButton>
              </form>
            </div>
          )}
` + anchor;
  if (!l.includes(anchor)) { console.log("leader anchor NOT FOUND"); process.exit(1); }
  l = l.replace(anchor, inject);
  fs.writeFileSync("src/app/console/leader/page.tsx", l);
}
console.log("leader init hint added:", l.includes("initInitiativesAction"));
