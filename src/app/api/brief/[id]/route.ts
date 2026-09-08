import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { computeCountyStats } from "@/lib/county-stats";
import { audit } from "@/lib/compliance";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user || !["admin", "region", "finance"].includes(user.role)) return new NextResponse("未授权", { status: 401 });
  const { id } = await params;
  const d = db();
  const c = d.prepare("SELECT * FROM counties WHERE id=?").get(Number(id)) as any;
  if (!c) return new NextResponse("县域不存在", { status: 404 });
  const stats = computeCountyStats(c);
  const initiatives = d.prepare("SELECT * FROM initiatives WHERE county_id=? ORDER BY progress").all(c.id) as any[];
  const monthNow = new Date().getMonth() + 1;
  const alerts = d.prepare(`SELECT i.name FROM initiatives i WHERE i.county_id=? AND i.status IN ('red','yellow')`).all(c.id) as any[];
  const specs: string[] = (c.specialties || "").split(/[,,、]/).filter(Boolean);
  const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"/><title>${c.name}月度简报</title><style>
@page{size:A4;margin:16mm}
body{font-family:"Microsoft YaHei","PingFang SC",serif;color:#182034;font-size:11pt;line-height:1.9;max-width:210mm;margin:0 auto;padding:0 8mm}
.bar{position:sticky;top:0;background:#0f1d42;color:#fff;padding:8px 14px;font-size:13px;display:flex;gap:10px;align-items:center}
.bar button{margin-left:auto;background:#2563eb;color:#fff;border:none;border-radius:6px;padding:5px 12px;cursor:pointer}
h1{font-size:17pt;color:#0f1d42;border-bottom:3px solid #1d4ed8;padding-bottom:8px}
h2{font-size:12.5pt;color:#17408f;border-left:5px solid #1d4ed8;padding-left:9px;margin:16px 0 8px}
table{width:100%;border-collapse:collapse;font-size:10pt}td,th{border:1px solid #d5dcea;padding:6px 9px}th{background:#eff6ff;text-align:left}
@media print{.bar{display:none}}
</style></head><body>
<div class="bar"><b>${c.name} · ${monthNow} 月工作简报</b><button onclick="window.print()">🖨 打印 / 另存 PDF</button></div>
<h1>${c.name}县域经济月度简报（${new Date().toLocaleDateString("zh-CN")}）</h1>
<h2>一、本月重点</h2><p>${monthNow} 月按全年日历推进：<b>${["年货收官与返乡人才对接","品牌战略发布筹备","春季引爆与春耕备耕","百店百 IP 首批上线","五一消费季与消费券","电商年中冲刺与升学经济","暑期研学与夜经济","精深加工园招商专场","丰收节（年度最大战役）","国庆文旅黄金周","双十一与品牌维权月","年度复盘与来年部署"][monthNow - 1]}</b>。</p>
<h2>二、县域坐标（实时）</h2><p>全国 1836 建档县域第 <b>${stats.nationalRank}</b> 位（超越 ${stats.nationalPercentile}%）· ${c.province}省内第 <b>${stats.provinceRank}/${stats.provinceTotal}</b> 位 · 主导产业：${specs.join("/") || "—"} · 数据版本 ${c.data_version}</p>
<h2>三、十大工程进度</h2>
<table><tr><th>工程</th><th>进度</th><th>状态</th></tr>
${initiatives.map((i) => `<tr><td>${i.name}</td><td>${i.progress}%</td><td>${i.status === "green" ? "🟢 正常" : i.status === "yellow" ? "🟡 关注" : "🔴 滞后"}</td></tr>`).join("")}
</table>
<h2>四、需要协调事项</h2>
<p>${alerts.length ? alerts.map((a) => `「${a.name}」需要牵头部门说明滞后原因并在本月拉练会交账`).join("；") : "本月无滞后/关注工程，请保持节奏并准备季度评估材料。"}</p>
<p style="color:#8a97ad;font-size:9pt;margin-top:18px">🛡 AI数字水印 · 依据 1836 档案库实时计算 · 生成于 ${new Date().toLocaleString("zh-CN")}</p>
</body></html>`;
  audit(user, "生成月度简报", c.name, `${monthNow} 月`);
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
