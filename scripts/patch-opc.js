const fs = require("fs");
const p = "src/app/console/opc/page.tsx";
let s = fs.readFileSync(p, "utf8");

// 1) imports + searchParams + 过滤参数
s = s.replace(
  'import { MATERIAL_TYPES } from "@/lib/types";',
  'import { MATERIAL_TYPES } from "@/lib/types";\nimport { saveMaterialAction } from "@/lib/actions";\nimport { SubmitButton } from "@/components/client";'
);
s = s.replace(
  'export default async function OpcPage() {\n  const user = await requireRole(["admin", "region", "opc"]);',
  'export default async function OpcPage({ searchParams }: { searchParams: Promise<any> }) {\n  const user = await requireRole(["admin", "region", "opc"]);\n  const sp: any = await searchParams;\n  const taskType = sp.type || "all";'
);
// 2) 任务池查询按类型过滤
s = s.replace(
  "    ${isOpc ? \"WHERE w.opc_id = ? OR w.status='open'\" : \"\"} ORDER BY (w.status='open') DESC, w.updated_at DESC LIMIT 30`)
    .all(...(isOpc ? [user.id] : [])) as any[];",
  "    ${isOpc ? \"WHERE (w.opc_id = ? OR w.status='open')\" : \"\"} ${taskType !== \"all\" ? (isOpc ? \"AND\" : \"WHERE\") + \" w.kind=?\" : \"\"} ORDER BY (w.status='open') DESC, w.updated_at DESC LIMIT 30`)\n    .all(...(isOpc ? [user.id, ...(taskType !== \"all\" ? [taskType] : [])] : (taskType !== \"all\" ? [taskType] : []))) as any[];"
);
// 3) 筛选 chips
s = s.replace(
  '      <Panel title={isOpc ? "我的任务池" : "全部创作者任务池"} desc="普通链路任务：采集 → 诊断 → 生成 → 验收 → 交付；点击进入工单操作">',
  [
    '      <div className="flex gap-1.5 mb-3">',
    '        {[["all", "全部任务"], ["normal", "采集/交付任务"], ["backfill", "数据补录任务"], ["gov", "政企专项"]].map(([k, label]) => (',
    '          <Link key={k} href={`/console/opc?type=${k}`} className={`badge ${taskType === k ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>{label}</Link>',
    '        ))}',
    '      </div>',
    '      <Panel title={isOpc ? "我的任务池" : "全部创作者任务池"} desc="普通链路：采集→诊断→生成→验收→交付；补录任务：按清单完成县域档案字段补录；点击进入工单操作">',
  ].join("\n")
);
fs.writeFileSync(p, s);
console.log("opc part1 done");
