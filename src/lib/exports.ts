import { NextRequest, NextResponse } from "next/server";
import { db } from "./db";
import { getSessionUser } from "./auth";
import { audit, getApiConfig, applyWatermark } from "./compliance";

function csv(rows: (string | number)[][]) {
  return "\ufeff" + rows.map((r) => r.map((c) => `"${String(c ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
}

async function guard(roles: string[]) {
  const u = await getSessionUser();
  if (!u || !roles.includes(u.role)) return null;
  return u;
}

export async function countiesExport() {
  const u = await guard(["admin", "finance", "region"]);
  if (!u) return new NextResponse("未授权", { status: 401 });
  const rows: (string | number)[][] = [["县域", "省", "市", "区划码", "区域", "GDP(亿)", "人口(万)", "评级", "三产占比%", "物产/产业", "非遗", "文旅", "龙头企业", "城市配套", "研判", "数据版本"]];
  for (const c of db().prepare("SELECT * FROM counties ORDER BY province, gdp_yi DESC").all() as any[]) {
    rows.push([c.name, c.province, c.city, c.code, c.region, c.gdp_yi, c.population_wan, c.econ_grade, c.tertiary_ratio, c.specialties, c.intangible, c.tourism, c.firms, c.supporting, c.analysis, c.data_version]);
  }
  audit(u, "导出县域资源", "counties.csv", `${rows.length - 1} 行（含水印导出审计）`);
  return new NextResponse(csv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="counties.csv"` },
  });
}

export async function reconciliationExport(req: NextRequest) {
  const u = await guard(["admin", "finance"]);
  if (!u) return new NextResponse("未授权（对账凭证仅总部财务/总部运营可导出）", { status: 401 });
  const orderId = req.nextUrl.searchParams.get("orderId");
  const month = req.nextUrl.searchParams.get("month");
  const d = db();
  const rows: (string | number)[][] = [["对账凭证", month ? `月份：${month}` : orderId ? `订单：${orderId}` : "全量", "导出人", u.name, new Date().toLocaleString("zh-CN")]];
  rows.push([]);
  rows.push(["订单号", "类型", "客户", "县域", "套餐", "金额", "订单状态", "对账状态", "签约日期"]);
  let orders: any[];
  if (orderId) orders = d.prepare("SELECT o.*, c.name county, m.name merchant, g.name project FROM orders o LEFT JOIN counties c ON c.id=o.county_id LEFT JOIN merchants m ON m.id=o.merchant_id LEFT JOIN gov_projects g ON g.id=o.gov_project_id WHERE o.id=?").all(Number(orderId));
  else if (month) orders = d.prepare(`SELECT o.*, c.name county, m.name merchant, g.name project FROM orders o LEFT JOIN counties c ON c.id=o.county_id LEFT JOIN merchants m ON m.id=o.merchant_id LEFT JOIN gov_projects g ON g.id=o.gov_project_id WHERE strftime('%Y-%m', COALESCE(o.signed_at, o.created_at))=?`).all(month);
  else orders = d.prepare(`SELECT o.*, c.name county, m.name merchant, g.name project FROM orders o LEFT JOIN counties c ON c.id=o.county_id LEFT JOIN merchants m ON m.id=o.merchant_id LEFT JOIN gov_projects g ON g.id=o.gov_project_id ORDER BY o.id DESC`).all();
  const st: Record<string, string> = { draft: "待签约", signed: "已签约", delivering: "交付中", suspended: "暂停", done: "已完成", terminated: "已终止" };
  const fs: Record<string, string> = { unbilled: "未开票", billed: "已开票", paid: "已回款" };
  let total = 0;
  for (const o of orders) {
    total += Number(o.amount);
    rows.push([o.no, o.kind === "gov" ? "政企" : "商家", o.merchant || o.project || "", o.county || "", o.plan_name, Number(o.amount), st[o.status] || o.status, fs[o.finance_status] || o.finance_status, o.signed_at || ""]);
  }
  rows.push([]);
  rows.push(["合计", "", "", "", "", total, "", "", ""]);
  const cfg = getApiConfig();
  rows.push([`AI数字水印：${cfg.watermark} | 导出人：${u.name}（${u.role}）| 本凭证由系统生成`]);
  audit(u, "导出对账凭证", orderId ? `order#${orderId}` : `month:${month}`, `共 ${orders.length} 单 / ¥${total}`);
  return new NextResponse(csv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="reconciliation.csv"` },
  });
}

export async function govpackExport(req: NextRequest) {
  const u = await guard(["admin", "region"]);
  if (!u) return new NextResponse("未授权（政企物料包仅总部/区县可下载）", { status: 401 });
  const woId = Number(req.nextUrl.searchParams.get("woId") || 0);
  const d = db();
  const wo = d.prepare("SELECT w.*, c.name county, c.province FROM workorders w LEFT JOIN counties c ON c.id=w.county_id WHERE w.id=?").get(woId) as any;
  if (!wo || wo.kind !== "gov") return new NextResponse("政企工单不存在", { status: 404 });
  const materials: any[] = JSON.parse(wo.materials || "[]");
  const sample = JSON.parse(wo.sample || "null");
  const cfg = getApiConfig();
  let md = `# 政企成套物料包 · ${wo.title}\n\n- 工单号：${wo.no}\n- 县域：${wo.province}${wo.county}\n- 赛道：${wo.track}\n- 交付进度：第 ${wo.gov_step} / 10 步\n- 生成方：全国县域经济AI智能体系统\n\n`;
  if (sample) md += `## 样片（${sample.approved ? "已验收" : "待验收"}）\n\n### ${sample.title}\n\n${sample.content || "（样片内容以工单物料池归档为准）"}\n\n---\n\n`;
  materials.forEach((m, i) => {
    md += `## 物料 ${i + 1} · ${m.title}\n\n- 类型：${m.type}｜生成：${m.via === "live" ? "实时模型" : "模板引擎"}｜时间：${m.ts}\n\n${m.content}\n\n---\n\n`;
  });
  md += applyWatermark(`> 本物料包含品牌资产、内容资产、活动资产与渠道资产，由 5位AI员工协同生成，全程经敏感词过滤与合规校验。`, cfg.watermark || "AI生成");
  audit(u, "下载政企物料包", wo.no, `${materials.length} 件物料`);
  return new NextResponse(md, {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="govpack-${wo.no}.md"` },
  });
}
