import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { generate } from "@/lib/ai";
import { MATERIAL_TYPES } from "@/lib/types";

export const dynamic = "force-dynamic";

// 开放生成 API（供外部系统调用；会话鉴权 + 审计）
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const county = String(body.county || "");
  const material = String(body.material || "video_script");
  const agent = String(body.agent || "brand");
  const d = (await import("@/lib/db")).db();
  const countyRow = county ? ((await import("@/lib/lookups")).resolveCountyName(county) as any) : null;
  const industryRow = body.industry ? (d.prepare("SELECT * FROM industries WHERE code=? OR name=?").get(String(body.industry), String(body.industry)) as any) : null;
  const res = await generate({
    agent: agent as any,
    material,
    county: countyRow?.name || county || "演示县",
    province: countyRow?.province || "演示省",
    specialties: countyRow?.specialties || "",
    industry: industryRow?.name || String(body.industry || "县域特色产业"),
    keywords: industryRow?.keywords || "",
    pains: industryRow ? JSON.parse(industryRow.pains) : ["获客难", "信任建立难"],
    merchant: body.merchant ? String(body.merchant) : undefined,
    countyData: countyRow,
    qty: Number(body.qty || 1),
    extra: body.extra ? String(body.extra) : undefined,
  });
  return NextResponse.json({
    ok: true,
    via: res.via,
    model: res.model,
    latency_ms: res.latency_ms,
    material: MATERIAL_TYPES[material] || material,
    blocked: res.blocked,
    review: res.review,
    title: res.title,
    content: res.content,
  });
}
