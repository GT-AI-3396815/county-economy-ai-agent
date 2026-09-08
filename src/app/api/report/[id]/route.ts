import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildCountyReport, buildOnePager } from "@/lib/county-report";
import { computeCountyStats } from "@/lib/county-stats";
import { buildReportHtml } from "@/lib/report-html";
import { audit } from "@/lib/compliance";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user || !["admin", "region", "finance"].includes(user.role)) {
    return new NextResponse("未授权（报告导出仅限总部/县域运营/财务角色）", { status: 401 });
  }
  const { id } = await params;
  const county = db().prepare("SELECT * FROM counties WHERE id=?").get(Number(id)) as any;
  if (!county) return new NextResponse("县域不存在", { status: 404 });
  const stats = computeCountyStats(county);
  const rep = buildCountyReport(county, stats);
  const mode = req.nextUrl.searchParams.get("mode") || "print";

  if (mode === "onepager") {
    const op = buildOnePager(county, stats);
    const { mdToHtml } = await import("@/lib/md");
    const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"/><title>${op.title}</title><style>
@page{size:A4;margin:14mm}
body{font-family:"Microsoft YaHei","PingFang SC",serif;color:#182034;font-size:10.5pt;line-height:1.75;margin:0 auto;max-width:210mm;padding:0 6mm}
.print-bar{position:sticky;top:0;background:#0f1d42;color:#fff;padding:9px 14px;display:flex;gap:12px;align-items:center;font-size:13px;margin-bottom:12px}
.print-bar button{margin-left:auto;background:#2563eb;color:#fff;border:none;border-radius:6px;padding:6px 14px;font-size:13px;cursor:pointer}
h1{font-size:16pt;color:#8b1a1a;border-bottom:3px solid #8b1a1a;padding-bottom:8px}
h2{font-size:12pt;color:#17408f;border-left:5px solid #1d4ed8;padding-left:9px;margin:14px 0 6px}
table{width:100%;border-collapse:collapse;font-size:9.5pt}td{border:1px solid #d5dcea;padding:4px 8px;background:#f8fbff}
blockquote{background:#f2f6ff;border-left:4px solid #1d4ed8;margin:10px 0;padding:8px 12px;color:#41506b;font-size:9.5pt}
@media print{.print-bar{display:none}}
</style></head><body><div class='notice' style='background:#fdf6e3;border:1px solid #e6d9a8;border-radius:6px;padding:6px 10px;margin:10px 0;font-size:9.5pt;color:#7a6a2f'>📋 口径说明：本页经济指标为档案库测算口径（正式引用以统计局公报为准）；领导班子以官网公示为准。</div><h1><button onclick="window.print()">🖨 打印 / 另存为 PDF</button></div>${mdToHtml(op.markdown)}<div style='margin-top:24px;text-align:right;color:#41506b;font-size:10.5pt'>全国县域经济AI智能体系统（代拟）<br/>${new Date().toLocaleDateString('zh-CN')}</div></body></html>`;
    audit(user, "导出一页纸汇报", county.name, "P0 领导版");
    return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
  if (mode === "md") {
    audit(user, "导出报告(MD)", county.name, `${rep.content.length} 字`);
    return new NextResponse(rep.content, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="county-report-${county.code || county.id}.md"`,
      },
    });
  }
  const html = buildReportHtml({ title: rep.title, markdown: rep.content, county, stats, autoPrint: false });
  audit(user, mode === "doc" ? "导出报告(Word)" : "导出报告(PDF视图)", county.name, `${rep.content.replace(/\s/g, "").length} 字 · 数据版本 ${county.data_version}`);
  if (mode === "doc") {
    return new NextResponse(html, {
      headers: {
        "Content-Type": "application/msword; charset=utf-8",
        "Content-Disposition": `attachment; filename="county-report-${county.code || county.id}.doc"`,
      },
    });
  }
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
