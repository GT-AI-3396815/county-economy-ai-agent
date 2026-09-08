// 报告专业排版：HTML（打印/PDF）与 Word 兼容输出
import { mdToHtml } from "./md";
import type { CountyStats } from "./county-stats";

function tocOf(md: string): string {
  const items = md.split(/\r?\n/).filter((l) => /^# /.test(l.trim())).map((l) => l.trim().slice(2));
  return items.slice(1).map((t) => `<li>${t}</li>`).join("");
}

export function buildReportHtml(opts: {
  title: string; markdown: string; county: any; stats: CountyStats; autoPrint: boolean;
}): string {
  const { title, markdown, county, stats, autoPrint } = opts;
  // 封面已含主标题，正文中首个 H1 去重
  const bodyMd = markdown.replace(/^#[^\n]*\n/, "");
  const body = mdToHtml(bodyMd);
  const now = new Date().toLocaleString("zh-CN");
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8"/>
<title>${title}</title>
<style>
  @page { size: A4; margin: 20mm 16mm 18mm; }
  * { box-sizing: border-box; }
  body { font-family: "Microsoft YaHei","PingFang SC","Hiragino Sans GB","Noto Sans SC",SimSun,serif; color:#182034; font-size:11.5pt; line-height:1.95; margin:0 auto; max-width:210mm; background:#fff; padding:0 8mm; }
  .print-bar { position:sticky; top:0; z-index:9; background:#0f1d42; color:#fff; padding:10px 16px; display:flex; gap:12px; align-items:center; font-size:13px; }
  .print-bar b { margin-right:auto; }
  .print-bar button { background:#2563eb; color:#fff; border:none; border-radius:6px; padding:7px 16px; font-size:13px; cursor:pointer; }
  .cover { text-align:center; padding:9vh 10px 30px; border-bottom:6px solid #1d4ed8; page-break-after:always; }
  .cover .kicker { color:#1d4ed8; letter-spacing:.4em; font-size:10pt; font-weight:700; }
  .cover h1 { color:#8b1a1a; font-size:25pt; line-height:1.4; margin:.35em 0 .2em; border:none; color:#0f1d42; }
  .cover .sub { color:#5a6a85; font-size:11pt; }
  .cover .divider { width:88px; height:4px; background:#2563eb; margin:18px auto; }
  table.meta { width:100%; border-collapse:collapse; margin-top:26px; font-size:10.5pt; text-align:left; }
  table.meta td { border:1px solid #d7deeb; padding:7px 11px; }
  table.meta td.k { background:#f2f6ff; width:9.5em; color:#41506b; font-weight:600; }
  h1 { page-break-before:always; font-size:15.5pt; color:#12326e; border-bottom:2.5px solid #1d4ed8; padding-bottom:6px; margin:0 0 14px; }
  h2 { font-size:12.5pt; color:#17408f; margin:1.5em 0 .55em; border-left:5px solid #1d4ed8; padding-left:9px; }
  h3 { font-size:11.5pt; color:#1d4ed8; margin:1.2em 0 .4em; }
  p { margin:.55em 0; text-align:justify; }
  strong { color:#0f2a66; }
  ul { padding-left:1.6em; margin:.5em 0; } li { margin:.3em 0; }
  blockquote { background:#f2f6ff; border-left:4px solid #1d4ed8; margin:10px 0; padding:9px 13px; color:#41506b; font-size:10.5pt; text-align:left; }
  table { width:100%; border-collapse:collapse; font-size:9.5pt; margin:10px 0 16px; page-break-inside:avoid; }
  th { background:#1d4ed8; color:#fff; padding:6px 9px; border:1px solid #1d4ed8; font-weight:600; text-align:left; }
  td { border:1px solid #d5dcea; padding:5px 9px; vertical-align:top; }
  tbody tr:nth-child(even) td { background:#f4f7fd; }
  hr { border:none; border-top:1px solid #d5dcea; margin:18px 0; }
  .toc { page-break-after:always; }
  .toc h1 { page-break-before:auto; }
  .toc ol { padding-left:1.8em; font-size:11.5pt; columns:2; column-gap:3em; }
  .toc li { margin:.4em 0; color:#243b60; }
  .watermark { margin-top:28px; border-top:1px solid #ccd6ea; padding-top:10px; color:#8a97ad; font-size:8.5pt; line-height:1.7; }
  @media print { .print-bar { display:none; } body { padding:0; } }
</style>
</head>
<body>
<div class="print-bar"><b>${title}</b><span style="opacity:.75">点击右侧按钮 → 在打印对话框中选择「另存为 PDF」即可导出 PDF 版</span><button onclick="window.print()">🖨 导出 PDF / 打印</button></div>
<div class="cover">
  <div style="text-align:center;color:#8b1a1a;font-size:10pt;letter-spacing:3px;margin-bottom:8px">★ 政务文书 · 红头版 ★</div>
  <div class="kicker">全国县域经济AI智能体系统 · 5位AI员工协同编制</div>
  <h1>${title}</h1>
  <div class="sub">${county.province}省${county.city || county.province} · ${county.name}（区划编码 ${county.code || "—"} · ${county.region || "华中"}区域）</div>
  <div class="divider"></div>
  <table class="meta">
    <tr><td class="k">GDP / 人口</td><td>约 ${Math.round(county.gdp_yi)} 亿元 · ${county.population_wan} 万人（${county.econ_grade} 档县域）</td></tr>
    <tr><td class="k">全国竞争力坐标</td><td>1836 建档县域第 ${stats.nationalRank} / ${stats.nationalTotal} 位 · 超越 ${stats.nationalPercentile}% · ${county.province}省内第 ${stats.provinceRank}/${stats.provinceTotal} 位</td></tr>
    <tr><td class="k">数据版本</td><td>${county.data_version || "v2026Q3"}（档案更新 ${county.updated_at || "—"} · 排名计算 ${stats.computedAt}）</td></tr>
    <tr><td class="k">主导产业</td><td>${(county.specialties || "—").split(",").join(" / ")}</td></tr>
    <tr><td class="k">报告字数</td><td>约 ${markdown.replace(/\s/g, "").length} 字（18 章 + 2 附录）</td></tr>
    <tr><td class="k">生成时间</td><td>${now}</td></tr>
  </table>
</div>
<div class="toc">
  <h1>目 录</h1>
  <ol>${tocOf(markdown)}</ol>
</div>
${body}
<div class="watermark">🛡 AI数字水印：本报告由全国县域经济AI智能体系统 5位AI员工（品牌顾问牵头）协同生成，经敏感词过滤与广告法合规校验；经济指标为档案库口径化测算，正式引用以统计部门公报为准；领导班子成员以官方公示为准，本系统不存储未经核实的个人信息。数据版本 ${county.data_version || "v2026Q3"} · 生成于 ${now}</div>
${autoPrint ? "<script>window.onload=function(){setTimeout(function(){window.print()},500)}</script>" : ""}
</body>
</html>`;
}
