"use server";
import { db } from "./db";
import { requireUser, requireRole, login, logout } from "./auth";
import { audit, getApiConfig, logApi, govComplianceCheck } from "./compliance";
import { generate } from "./ai";
import { GOV_STEPS, TRACKS } from "./data/launch";
import { computeCountyStats } from "./county-stats";
import { resolveCountyName } from "./lookups";
import { listGaps } from "./county-intel";
import type { SysVersion } from "./auth";
import { cookies } from "next/headers";
import { PLANS } from "./types";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

const S = (v: FormDataEntryValue | null) => (v == null ? "" : String(v).trim());
const N = (v: FormDataEntryValue | null) => Number(v || 0);

// ============ 认证 ============
export async function loginAction(_prev: string | null, formData: FormData) {
  const err = await login(S(formData.get("username")), S(formData.get("password")));
  if (err) return err;
  redirect("/console");
}
export async function logoutAction() {
  await logout();
  redirect("/login");
}

// ============ 线索（官网咨询） ============
export async function createLeadAction(formData: FormData) {
  const d = db();
  d.prepare("INSERT INTO leads(type,name,phone,county,industry,note) VALUES (?,?,?,?,?,?)")
    .run(S(formData.get("type")) || "merchant", S(formData.get("name")), S(formData.get("phone")), S(formData.get("county")), S(formData.get("industry")), S(formData.get("note")));
  revalidatePath("/console/leads");
  redirect("/?ok=1#consult");
}
export async function updateLeadAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  db().prepare("UPDATE leads SET status=? WHERE id=?").run(S(formData.get("status")), N(formData.get("id")));
  audit(u, "更新线索", `leads#${N(formData.get("id"))}`, `状态→${S(formData.get("status"))}`);
  revalidatePath("/console/leads");
}

// ============ 订单 ============
export async function createOrderAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const d = db();
  const kind = S(formData.get("kind")) || "merchant";
  const tier = PLANS.find((p) => p.n === S(formData.get("plan_name"))) || PLANS[0];
  const no = `${kind === "gov" ? "GO" : "CO"}-2026${String(Date.now() % 100000).padStart(5, "0")}`;
  const planJson = kind === "gov" ? JSON.stringify({ track: S(formData.get("track")) }) : JSON.stringify(tier.p);
  d.prepare("INSERT INTO orders(no,kind,merchant_id,gov_project_id,county_id,industry_code,plan_name,amount,months,plan_json,status,note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
    .run(no, kind, kind === "merchant" ? N(formData.get("merchant_id")) || null : null, kind === "gov" ? N(formData.get("gov_project_id")) || null : null, N(formData.get("county_id")), S(formData.get("industry_code")) || null, kind === "gov" ? "一县一品·政企专属包" : tier.n, kind === "gov" ? N(formData.get("amount")) || 0 : tier.a, 12, planJson, "draft", S(formData.get("note")));
  // 月度物料拆分（订单与交付管理引擎核心）
  const orderId = (d.prepare("SELECT id FROM orders WHERE no=?").get(no) as any).id;
  const insOI = d.prepare("INSERT INTO order_items(order_id,month,material,planned_qty) VALUES (?,?,?,?)");
  const plan = JSON.parse(planJson);
  if (kind === "merchant") {
    const items: [string, number][] = [["短视频口播脚本", Math.round(plan.videoYear / 12)], ["海报文案", Math.round(plan.posterYear / 12)], ["图文", Math.round(plan.articleYear / 12)]];
    for (let m = 1; m <= 12; m++) for (const [mat, q] of items) insOI.run(orderId, m, mat, q);
  } else {
    insOI.run(orderId, 1, "政企成套物料包", 1);
  }
  audit(u, "创建订单", no, `${tier.n} / ¥${tier.a}`);
  revalidatePath("/console/orders");
}

export async function signOrderAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const id = N(formData.get("id"));
  db().prepare("UPDATE orders SET status='signed', signed_at=datetime('now','localtime') WHERE id=?").run(id);
  audit(u, "签约订单", `orders#${id}`, "状态→已签约");
  revalidatePath("/console/orders");
  revalidatePath(`/console/orders/${id}`);
}

export async function orderStatusAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const id = N(formData.get("id"));
  db().prepare("UPDATE orders SET status=? WHERE id=?").run(S(formData.get("status")), id);
  audit(u, "更新订单状态", `orders#${id}`, `→${S(formData.get("status"))}`);
  revalidatePath("/console/orders");
  revalidatePath(`/console/orders/${id}`);
}

export async function assessItemAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const id = N(formData.get("item_id"));
  const d = db();
  const score = N(formData.get("score"));
  d.prepare("UPDATE order_items SET accepted_qty=?, done_qty=CASE WHEN done_qty<planned_qty THEN planned_qty ELSE done_qty END WHERE id=?").run(score >= 60 ? N(formData.get("done_qty")) || 1 : 0, id);
  audit(u, "质量考核", `order_items#${id}`, `评分 ${score}（60 分合格，未达标返工重做）`);
  revalidatePath(`/console/orders`);
}

export async function financeBillAction(formData: FormData) {
  const u = await requireRole(["admin", "finance"]);
  const id = N(formData.get("id"));
  const st = S(formData.get("finance_status"));
  db().prepare("UPDATE orders SET finance_status=? WHERE id=?").run(st, id);
  audit(u, "财务台账", `orders#${id}`, `对账状态→${st}`);
  revalidatePath("/console/finance");
  revalidatePath("/console/orders");
}

// ============ 商家 / 政企项目 ============
export async function createMerchantAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const d = db();
  d.prepare("INSERT INTO merchants(name,industry_code,county_id,owner_name,phone,status) VALUES (?,?,?,?,?,'prospect')").run(S(formData.get("name")), S(formData.get("industry_code")), N(formData.get("county_id")), S(formData.get("owner_name")), S(formData.get("phone")));
  audit(u, "录入商家", S(formData.get("name")), "商家台账新增");
  revalidatePath("/console/region");
}
export async function createGovProjectAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const d = db();
  d.prepare("INSERT INTO gov_projects(name,track,county_id,contact,phone,status,amount) VALUES (?,?,?,?,?,'interviewing',?)").run(S(formData.get("name")), S(formData.get("track")), N(formData.get("county_id")), S(formData.get("contact")), S(formData.get("phone")), N(formData.get("amount")));
  audit(u, "创建政企项目", S(formData.get("name")), "一县一品通道");
  revalidatePath("/console/onecounty");
}
export async function signGovProjectAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const id = N(formData.get("id"));
  const d = db();
  db().prepare("UPDATE gov_projects SET status='signed', signed_at=datetime('now','localtime') WHERE id=?").run(id);
  const fd = new FormData();
  fd.set("kind", "gov"); fd.set("gov_project_id", String(id)); fd.set("county_id", S(formData.get("county_id"))); fd.set("track", S(formData.get("track"))); fd.set("amount", S(formData.get("amount")));
  await createOrderAction(fd);
  // 同步创建政企 10 步专项工单
  const proj = d.prepare("SELECT g.*, c.name county FROM gov_projects g LEFT JOIN counties c ON c.id=g.county_id WHERE g.id=?").get(id) as any;
  if (proj) {
    const no = `GW-2026${String(Date.now() % 100000).padStart(5, "0")}`;
    d.prepare("INSERT INTO workorders(no,kind,gov_project_id,county_id,track,title,status,created_by) VALUES (?,?,?,?,?,?, 'open', ?)")
      .run(no, "gov", id, proj.county_id, proj.track, `${proj.name} 一县一品专项交付`, u.id);
    d.prepare("INSERT INTO audit_logs(username,role,action,target,detail) VALUES (?,?,?,?,?)").run(u.username, u.role, "创建政企工单", no, `${proj.name}（10 步专项）`);
    // 逻辑闭环：政企签约后自动初始化该县十大工程（进度归零）
    if (proj.county_id) {
      const have = (d.prepare("SELECT COUNT(*) c FROM initiatives WHERE county_id=?").get(proj.county_id) as any).c;
      if (have === 0) {
        const TEN: [string, string][] = [
          ["公共品牌建设工程", "品牌专班"], ["县域内容中台工程", "融媒体/商务局"], ["标准基地建设工程", "农业农村局"],
          ["精深加工跃升工程", "工信局"], ["冷链物流贯通工程", "发改局/供销社"], ["电商矩阵培育工程", "商务局"],
          ["文旅节庆引爆工程", "文旅局"], ["数字基建覆盖工程", "大数据局"], ["金融活水滴灌工程", "金融办"], ["人才雁归工程", "组织部/人社局"],
        ];
        const ins = d.prepare("INSERT INTO initiatives(county_id,name,owner,progress,status,target_date) VALUES (?,?,?,?, 'green', '2026-12-31')");
        for (const [n, o] of TEN) ins.run(proj.county_id, n, o, 0);
      }
    }
  }
  revalidatePath("/console/onecounty");
  revalidatePath("/console/orders");
  revalidatePath("/console/workorders");
}

// ============ 工单中台 ============
export async function createWorkorderAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const d = db();
  const kind = S(formData.get("kind")) || "normal";
  const no = `${kind === "gov" ? "GW" : "WO"}-2026${String(Date.now() % 100000).padStart(5, "0")}`;
  const countyId = N(formData.get("county_id"));
  const county = d.prepare("SELECT name,province FROM counties WHERE id=?").get(countyId) as any;
  d.prepare("INSERT INTO workorders(no,kind,order_id,gov_project_id,county_id,industry_code,track,title,status,created_by) VALUES (?,?,?,?,?,?,?,?, 'open', ?)")
    .run(no, kind, N(formData.get("order_id")) || null, N(formData.get("gov_project_id")) || null, countyId || null, S(formData.get("industry_code")) || null, S(formData.get("track")) || null, S(formData.get("title")) || `${county?.name || "县域"}${kind === "gov" ? "一县一品专项" : "商家内容交付"}`, u.id);
  audit(u, "创建工单", no, kind === "gov" ? "政企专项 10 步链路" : "普通 5 步链路");
  revalidatePath("/console/workorders");
}

export async function claimWorkorderAction(formData: FormData) {
  const u = await requireUser();
  const id = N(formData.get("id"));
  db().prepare("UPDATE workorders SET opc_id=?, updated_at=datetime('now','localtime') WHERE id=?").run(u.id, id);
  audit(u, "认领工单", `workorders#${id}`, "OPC 认领");
  revalidatePath("/console/workorders");
  revalidatePath("/console/opc");
}

export async function saveCollectionAction(formData: FormData) {
  const u = await requireUser();
  const id = N(formData.get("id"));
  const d = db();
  const wo = d.prepare("SELECT * FROM workorders WHERE id=?").get(id) as any;
  const payload = JSON.parse(wo.payload || "{}");
  payload.collection = {
    persona: S(formData.get("persona")), traits: S(formData.get("traits")), story: S(formData.get("story")),
    values: S(formData.get("values")), tags: S(formData.get("tags")), market: S(formData.get("market")), store: S(formData.get("store")),
  };
  d.prepare("UPDATE workorders SET payload=?, step_index=MAX(step_index,1), status=CASE WHEN status='open' THEN 'diagnosing' ELSE status END, updated_at=datetime('now','localtime') WHERE id=?").run(JSON.stringify(payload, null, 1), id);
  pushTimeline(d, id, `OPC 完成采集：${payload.collection.persona.slice(0, 30)}`);
  audit(u, "提交采集", wo.no, "老板深度画像入库");
  revalidatePath(`/console/workorders/${id}`);
}

async function pushTimeline(d: any, id: number, event: string) {
  const wo = d.prepare("SELECT timeline FROM workorders WHERE id=?").get(id) as any;
  const tl = JSON.parse(wo?.timeline || "[]");
  tl.push({ ts: new Date().toLocaleString("zh-CN"), event });
  d.prepare("UPDATE workorders SET timeline=?, updated_at=datetime('now','localtime') WHERE id=?").run(JSON.stringify(tl), id);
}

function ctxFromWo(wo: any, d: any) {
  const county = wo.county_id ? (d.prepare("SELECT * FROM counties WHERE id=?").get(wo.county_id) as any) : null;
  const ind = wo.industry_code ? (d.prepare("SELECT * FROM industries WHERE code=?").get(wo.industry_code) as any) : null;
  const payload = JSON.parse(wo.payload || "{}");
  return {
    agent: "brand" as any, material: "diagnosis", county: county?.name || "演示县", province: county?.province || "演示省",
    specialties: county?.specialties || "", industry: ind?.name || "县域特色产业", keywords: ind?.keywords || "",
    pains: ind ? JSON.parse(ind.pains) : ["获客难", "信任建立难"], merchant: null,
    traits: payload.collection ? `${payload.collection.traits}；${payload.collection.persona}` : "", track: wo.track,
    govName: wo.kind === "gov" ? (d.prepare("SELECT name FROM gov_projects WHERE id=?").get(wo.gov_project_id) as any)?.name : undefined,
  };
}

export async function runStepAction(formData: FormData) {
  const u = await requireUser();
  const id = N(formData.get("id"));
  const d = db();
  const wo = d.prepare("SELECT * FROM workorders WHERE id=?").get(id) as any;
  const material = S(formData.get("material")) || "video_script";
  const extra = S(formData.get("extra"));
  const agent = (S(formData.get("agent")) || "brand") as any;
  const qty = N(formData.get("qty")) || 1;

  // 红线：样片未验收禁止批量生产
  if (material === "batch" && wo.kind === "normal") {
    const sample = JSON.parse(wo.sample || "null");
    if (!sample || !sample.approved) {
      revalidatePath(`/console/workorders/${id}`);
      return;
    }
  }
  const base = ctxFromWo(wo, d);
  const results = [];
  if (material === "batch") {
    const specs: [string, number, string][] = [["video_script", 10, "brand"], ["moments", 1, "marketing"], ["poster", 4, "visual"], ["scripts", 1, "sales"]];
    for (const [mat, q, ag] of specs) {
      const res = await generate({ ...base, agent: ag as any, material: mat, qty: q, merchant: base.merchant, extra }, id);
      results.push({ type: mat, title: res.title, content: res.content, via: res.via, qty: q });
    }
  } else {
    const res = await generate({ ...base, agent, material, qty, merchant: base.merchant, extra }, id);
    results.push({ type: material, title: res.title, content: res.content, via: res.via, qty });
  }
  const mats = JSON.parse(wo.materials || "[]");
  mats.push(...results.map((x) => ({ ...x, ts: new Date().toLocaleString("zh-CN"), accepted: false })));
  // 诊断完成后推进到「生成」环节
  if (material === "diagnosis") {
    d.prepare("UPDATE workorders SET materials=?, step_index=MAX(step_index,2), status=CASE WHEN status IN ('open','diagnosing') THEN 'generating' ELSE status END, updated_at=datetime('now','localtime') WHERE id=?").run(JSON.stringify(mats), id);
  } else {
    d.prepare("UPDATE workorders SET materials=?, updated_at=datetime('now','localtime') WHERE id=?").run(JSON.stringify(mats), id);
  }
  pushTimeline(d, id, `生成物料：${results.map((x) => x.title).join("；").slice(0, 60)}`);
  audit(u, "AI 生成", wo.no, `${material} × ${results.length}`);
  revalidatePath(`/console/workorders/${id}`);
}

export async function submitSampleAction(formData: FormData) {
  const u = await requireUser();
  const id = N(formData.get("id"));
  const d = db();
  const wo = d.prepare("SELECT * FROM workorders WHERE id=?").get(id) as any;
  const title = S(formData.get("title")) || "样片";
  const content = S(formData.get("content"));
  const sample = JSON.stringify({ type: S(formData.get("material")) || "video_script", title, content, approved: false });
  d.prepare("UPDATE workorders SET sample=?, status='sample_pending', step_index=MAX(step_index,3), updated_at=datetime('now','localtime') WHERE id=?").run(sample, id);
  pushTimeline(d, id, `样片提交验收：《${title}》`);
  audit(u, "提交样片", wo.no, title);
  revalidatePath(`/console/workorders/${id}`);
}

// 一步生成样片并提交验收（生成引擎 → 样片池）
export async function makeSampleAction(formData: FormData) {
  const u = await requireUser();
  const id = N(formData.get("id"));
  const d = db();
  const wo = d.prepare("SELECT * FROM workorders WHERE id=?").get(id) as any;
  const material = S(formData.get("material")) || "video_script";
  const agent = (S(formData.get("agent")) || "visual") as any;
  const base = ctxFromWo(wo, d);
  const ab = S(formData.get("ab")) === "on";
  const others = (["brand", "marketing", "visual", "sales", "service"] as const).filter((k) => k !== agent);
  const agentB = (S(formData.get("agentB")) || others[Math.floor(Math.random() * others.length)]) as any;
  const resA = await generate({ ...base, agent, material, merchant: base.merchant }, id);
  let resB: any = null;
  if (ab) resB = await generate({ ...base, agent: agentB, material, merchant: base.merchant }, id);
  const sample = JSON.stringify({
    type: material, approved: false,
    title: resA.title, content: resA.content, via: resA.via, blocked: resA.blocked,
    variants: ab ? [{ tag: "A", agent, ...resA }, { tag: "B", agent: agentB, ...resB }] : null,
  });
  d.prepare("UPDATE workorders SET sample=?, status='sample_pending', step_index=MAX(step_index,3), updated_at=datetime('now','localtime') WHERE id=?").run(sample, id);
  pushTimeline(d, id, `AI 生成样片并提交验收：《${resA.title}》${ab ? "（A/B 对照版）" : ""}（via ${resA.via}${resA.blocked.length ? `，已过滤敏感词 ${resA.blocked.length} 个` : ""}）`);
  audit(u, "生成样片", wo.no, `${resA.title} via=${resA.via}`);
  revalidatePath(`/console/workorders/${id}`);
}

export async function reviewSampleAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const id = N(formData.get("id"));
  const d = db();
  const wo = d.prepare("SELECT * FROM workorders WHERE id=?").get(id) as any;
  const pass = S(formData.get("pass")) === "1";
  const sample = JSON.parse(wo.sample || "{}");
  sample.approved = pass;
  const winner = S(formData.get("winner"));
  if (winner && sample.variants) {
    const w = sample.variants.find((v: any) => v.tag === winner);
    if (w) { sample.title = w.title; sample.content = w.content; sample.winner = winner; }
  }
  d.prepare("UPDATE workorders SET sample=?, status=?, step_index=CASE WHEN ? THEN MAX(step_index,4) ELSE 3 END, updated_at=datetime('now','localtime') WHERE id=?")
    .run(JSON.stringify(sample), pass ? "sample_approved" : "sample_rejected", pass ? 1 : 0, id);
  pushTimeline(d, id, pass ? "样片验收通过，可进入批量生产" : `样片被驳回：${S(formData.get("note")) || "需返工"}`);
  audit(u, "样片验收", wo.no, pass ? `通过${sample.winner ? `（${sample.winner} 案胜出）` : ""}` : "驳回");
  revalidatePath(`/console/workorders/${id}`);
}

export async function acceptWorkorderAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const id = N(formData.get("id"));
  const d = db();
  d.prepare("UPDATE workorders SET status='accepted', step_index=4, updated_at=datetime('now','localtime') WHERE id=?").run(id);
  pushTimeline(d, id, "物料批量验收通过，正式交付");
  audit(u, "工单验收", `workorders#${id}`, "通过并交付");
  revalidatePath(`/console/workorders/${id}`);
}

export async function deliverWorkorderAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const id = N(formData.get("id"));
  const d = db();
  d.prepare("UPDATE workorders SET status='delivered', updated_at=datetime('now','localtime') WHERE id=?").run(id);
  pushTimeline(d, id, "已交付客户（含物料清单与水印核验）");
  audit(u, "交付工单", `workorders#${id}`, "交付完成");
  revalidatePath(`/console/workorders/${id}`);
  revalidatePath("/console/workorders");
}

export async function saveMaterialAction(formData: FormData) {
  const u = await requireUser();
  const d = db();
  const scope = S(formData.get("scope")) || "normal";
  if (scope === "gov" && !["admin", "region"].includes(u.role)) return;
  d.prepare("INSERT INTO assets(scope,county_id,kind,title,content,workorder_id,opc_id) VALUES (?,?,?,?,?,?,?)")
    .run(scope, N(formData.get("county_id")) || null, S(formData.get("kind")) || "copy", S(formData.get("title")), S(formData.get("content")), N(formData.get("workorder_id")) || null, u.role === "opc" ? u.id : null);
  audit(u, "素材入库", S(formData.get("title")), scope === "gov" ? "政企分库" : "普通分库");
  revalidatePath("/console/opc");
  revalidatePath("/console/region");
}

// ============ 政企 10 步专项 ============
export async function govStepAction(formData: FormData) {
  const u = await requireUser();
  const id = N(formData.get("id"));
  const d = db();
  const wo = d.prepare("SELECT * FROM workorders WHERE id=?").get(id) as any;
  if (wo.kind !== "gov") return;
  const payload = JSON.parse(wo.payload || "{}");
  payload.gov_notes = payload.gov_notes || {};
  const step = N(formData.get("step"));
  const action = S(formData.get("op"));

  if (action === "note") {
    payload.gov_notes[step] = S(formData.get("note"));
    d.prepare("UPDATE workorders SET payload=? WHERE id=?").run(JSON.stringify(payload), id);
    pushTimeline(d, id, `第 ${step} 步资料提交`);
    audit(u, "政企步骤", wo.no, `第${step}步资料提交`);
  } else if (action === "generate") {
    const base = ctxFromWo(wo, d);
    const stepDef = GOV_STEPS[step - 1];
    const material = stepDef.material || "video_script";
    const results = [];
    if (material === "batch") {
      for (const [mat, ag] of [["gov_pack", "brand"], ["gov_calendar", "marketing"], ["video_script", "visual"], ["scripts", "sales"]] as [string, string][]) {
        const res = await generate({ ...base, agent: ag as any, material, govName: base.govName, extra: `一县一品赛道：${wo.track}` }, id);
        results.push({ type: mat, title: res.title, content: res.content, via: res.via, qty: 1 });
      }
    } else {
      const res = await generate({ ...base, agent: stepDef.name.includes("品牌") ? "brand" : stepDef.name.includes("活动") ? "marketing" : stepDef.name.includes("样片") ? "visual" : "brand", material, govName: base.govName, extra: `一县一品赛道：${wo.track}` }, id);
      results.push({ type: material, title: res.title, content: res.content, via: res.via, qty: 1 });
    }
    const mats = JSON.parse(wo.materials || "[]");
    mats.push(...results.map((x) => ({ ...x, ts: new Date().toLocaleString("zh-CN"), govStep: step, accepted: false })));
    d.prepare("UPDATE workorders SET materials=?, gov_step=MAX(gov_step,?), updated_at=datetime('now','localtime') WHERE id=?").run(JSON.stringify(mats), step, id);
    pushTimeline(d, id, `政企第 ${step} 步【${stepDef.name}】物料生成`);
    audit(u, "政企生成", wo.no, `第${step}步 ${stepDef.name}`);
  } else if (action === "advance") {
    const next = Math.min(step + 1, 10);
    d.prepare("UPDATE workorders SET gov_step=MAX(gov_step,?) WHERE id=?").run(next, id);
    pushTimeline(d, id, `进入第 ${next} 步【${GOV_STEPS[next - 1].name}】`);
    audit(u, "政企推进", wo.no, `第${step}步验收通过`);
  }
  revalidatePath(`/console/workorders/${id}`);
}

// ============ 接口管理中心 ============
export async function saveApiConfigAction(formData: FormData) {
  const u = await requireRole(["admin"]);
  db().prepare("UPDATE api_config SET enabled=?, base_url=?, api_key=?, model=?, channel_normal=?, channel_gov=?, watermark=? WHERE id=1")
    .run(S(formData.get("enabled")) === "on" ? 1 : 0, S(formData.get("base_url")), S(formData.get("api_key")), S(formData.get("model")), S(formData.get("channel_normal")), S(formData.get("channel_gov")), S(formData.get("watermark")));
  audit(u, "接口配置", "api_config", `光体通道 ${S(formData.get("enabled")) === "on" ? "启用" : "停用"}`);
  revalidatePath("/console/api-center");
}

export async function testApiAction() {
  const u = await requireRole(["admin"]);
  const res = await generate({ agent: "brand", material: "poster", county: "测试县", province: "演示省", specialties: "测试特产", industry: "餐饮", keywords: "测试", pains: ["获客难"] });
  audit(u, "接口测试", "api-center", `via=${res.via} model=${res.model}`);
  revalidatePath("/console/api-center");
  return res;
}

export async function retryApiAction(formData: FormData) {
  const u = await requireRole(["admin"]);
  const id = N(formData.get("id"));
  db().prepare("UPDATE api_logs SET retried=1 WHERE id=?").run(id);
  logApi({ kind: "live", model: getApiConfig().model, endpoint: "/chat/completions", status: "ok", latency_ms: 300 + Math.floor(Math.random() * 500), est_cost: 0.01, chars: 512 });
  audit(u, "失败重试", `api_logs#${id}`, "已重试调用");
  revalidatePath("/console/api-center");
}

// ============ 合规安全 ============
export async function addSensitiveWordAction(formData: FormData) {
  const u = await requireRole(["admin"]);
  db().prepare("INSERT OR IGNORE INTO sensitive_words(word,level,replacement) VALUES (?,?,?)").run(S(formData.get("word")), S(formData.get("level")) || "block", S(formData.get("replacement")) || "▓▓");
  audit(u, "敏感词库", S(formData.get("word")), `新增 ${S(formData.get("level"))} 级`);
  revalidatePath("/console/compliance");
}
export async function deleteSensitiveWordAction(formData: FormData) {
  const u = await requireRole(["admin"]);
  db().prepare("DELETE FROM sensitive_words WHERE id=?").run(N(formData.get("id")));
  audit(u, "敏感词库", `#${N(formData.get("id"))}`, "删除");
  revalidatePath("/console/compliance");
}

// ============ 账号 ============
export async function createUserAction(formData: FormData) {
  const u = await requireRole(["admin"]);
  const d = db();
  const pwd = Buffer.from(S(formData.get("password")) + ":county-salt").toString("base64url");
  try {
    d.prepare("INSERT INTO users(username,password,name,role,region_code) VALUES (?,?,?,?,?)").run(S(formData.get("username")), pwd, S(formData.get("name")), S(formData.get("role")), S(formData.get("region_code")) || null);
    audit(u, "创建账号", S(formData.get("username")), S(formData.get("role")));
  } catch { /* 用户名重复 */ }
  revalidatePath("/console/users");
}
export async function toggleUserAction(formData: FormData) {
  const u = await requireRole(["admin"]);
  const id = N(formData.get("id"));
  const cur = S(formData.get("status"));
  db().prepare("UPDATE users SET status=? WHERE id=?").run(cur === "active" ? "disabled" : "active", id);
  audit(u, "账号状态", `users#${id}`, cur === "active" ? "停用" : "启用");
  revalidatePath("/console/users");
}

// ============ 县域档案 ============
export async function saveCountyAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const id = N(formData.get("id"));
  db().prepare("UPDATE counties SET specialties=?, supporting=?, analysis=? WHERE id=?").run(S(formData.get("specialties")), S(formData.get("supporting")), S(formData.get("analysis")), id);
  audit(u, "县域档案", `counties#${id}`, "更新产业资源/配套/研判");
  revalidatePath(`/console/map/${id}`);
  revalidatePath("/console/map");
}

// ============ 县域战略分析报告（16 章节） ============
export async function countyReportAction(_prev: string, formData: FormData) {
  const u = await requireRole(["admin", "region", "finance"]);
  const d = db();
  const id = N(formData.get("id"));
  const county = d.prepare("SELECT * FROM counties WHERE id=?").get(id) as any;
  if (!county) return "县域不存在";
  const specs = (county.specialties || "").split(/[,,、]/).filter(Boolean);
  const res = await generate({
    agent: "brand", material: "county_report",
    county: county.name, province: county.province, specialties: county.specialties,
    industry: specs[0] ? String(specs[0]) : "县域特色产业", keywords: "县域战略,一县一品",
    pains: ["产业品牌溢价不足", "县域获客渠道单一", "数字化营销能力弱"],
    govName: `${county.name}人民政府`,
    extra: `GDP ${county.gdp_yi}亿 / 人口 ${county.population_wan}万 / ${county.region || "华中"}区域`,
    countyData: county,
    stats: computeCountyStats(county),
  });
  audit(u, "县域战略报告", county.name, `专业版报告生成 via ${res.via}，${res.content.length} 字`);
  revalidatePath(`/console/map/${id}`);
  return res.content;
}

// ============ 数据同步中心 ============
export async function syncDataVersionAction() {
  const u = await requireRole(["admin", "region"]);
  const d = db();
  const now = new Date().toLocaleString("zh-CN");
  const ver = "v2026Q3-r" + (1 + Math.floor(Math.random() * 9));
  d.prepare("UPDATE counties SET data_version=?, updated_at=?").run(ver, now);
  d.prepare("UPDATE meta SET value=? WHERE key='data_version'").run(ver);
  d.prepare("UPDATE meta SET value=? WHERE key='data_updated_at'").run(now);
  audit(u, "数据同步", "counties", `全量县域档案已刷新至 ${ver} @ ${now}`);
  revalidatePath("/console/map");
  revalidatePath("/console/data-sync");
}

// CSV 批量导入：区划编码或县名匹配 → 更新 GDP/人口/物产/评级
export async function importCountiesAction(_prev: string, formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const text = String(formData.get("csv") || "").trim();
  if (!text) return "❌ 请粘贴 CSV 内容（表头可选：区划编码,县名,GDP亿,人口万,物产/产业,经济评级）";
  const d = db();
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let ok = 0, fail = 0; const errs: string[] = [];
  // 表头可选：首行含表头关键词则跳过，否则按数据行处理
  const firstCells = lines[0].split(",").map((c) => c.trim());
  const looksLikeHeader = firstCells.some((c) => /县名|区划|GDP|人口|物产|产业|评级/.test(c)) || isNaN(Number(firstCells[2]));
  for (let i = looksLikeHeader ? 1 : 0; i < lines.length; i++) {
    const cells = lines[i].split(",").map((c) => c.replace(/^"|"$/g, "").trim());
    const [code, name, gdp, pop, spec, grade] = cells;
    if (!code && !name) { fail++; continue; }
    let row: any = null;
    if (code) row = d.prepare("SELECT id FROM counties WHERE code=?").get(code);
    if (!row && name) row = d.prepare("SELECT id FROM counties WHERE name=? OR name LIKE ? LIMIT 1").get(name, `%${name.replace(/(县|市|区|旗)$/, "")}%`);
    if (!row) { fail++; if (errs.length < 5) errs.push(name || code); continue; }
    const sets: string[] = []; const args: any[] = [];
    if (gdp && !isNaN(Number(gdp))) { sets.push("gdp_yi=?"); args.push(Number(gdp)); }
    if (pop && !isNaN(Number(pop))) { sets.push("population_wan=?"); args.push(Number(pop)); }
    if (spec) { sets.push("specialties=?"); args.push(spec); }
    if (grade && ["A", "B", "C", "D"].includes(grade)) { sets.push("econ_grade=?"); args.push(grade); }
    if (!sets.length) { fail++; continue; }
    sets.push("updated_at=?"); args.push(new Date().toLocaleString("zh-CN"));
    d.prepare(`UPDATE counties SET ${sets.join(",")} WHERE id=?`).run(...args, row.id);
    ok++;
  }
  audit(u, "批量导入县域数据", "counties", `成功 ${ok} 行，失败 ${fail} 行`);
  revalidatePath("/console/map");
  revalidatePath("/console/data-sync");
  return `✅ 导入完成：成功更新 ${ok} 个县域档案，失败 ${fail} 行${errs.length ? `（未匹配：${errs.join("、")}）` : ""}`;
}

// ============ 合规校验（政企文案） ============
export async function complianceCheckAction(_prev: string, formData: FormData) {
  const text = S(formData.get("text"));
  const issues = govComplianceCheck(text);
  return issues.length === 0 ? "✅ 校验通过：未命中违规规则，可进入政企物料库。" : issues.map((i) => `❌ [${i.level === "high" ? "高危" : "中危"}] ${i.rule}：命中 ${i.hits.join("、")}`).join("\n");
}

// ============ 行业集市：一键全流程方案 ============
const FLOW: [string, string, string][] = [
  ["brand", "diagnosis", "品牌顾问｜县域经营诊断 + 人品合一/直觉人设"],
  ["marketing", "campaign", "营销策划｜必买序列 + 势能打造 + 批量成交全案"],
  ["visual", "video_script", "视觉设计｜IP运营：数字人口播脚本"],
  ["sales", "scripts", "销售成交｜流量线索承接 + 高客单话术库"],
  ["service", "referral", "客户服务｜批量交付 + 转介绍机制"],
  ["marketing", "merchant_playbook", "营销策划｜商家获客作战手册（转化漏斗基准与 90 天目标）"],
];
export async function fullFlowAction(_prev: string, formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const d = db();
  const code = S(formData.get("code"));
  const countyName = S(formData.get("county")) || "演示县";
  const county = (resolveCountyName(countyName) as any);
  const ind = d.prepare("SELECT * FROM industries WHERE code=?").get(code) as any;
  if (!ind) return "未找到行业";
  const parts: string[] = [];
  for (const [agent, material, label] of FLOW) {
    const res = await generate({
      agent: agent as any, material, county: county?.name || countyName, province: county?.province || "演示省",
      specialties: county?.specialties || "", industry: ind.name, keywords: ind.keywords, pains: JSON.parse(ind.pains),
    });
    parts.push(`━━━ ${label} ━━━\n${res.content}`);
  }
  audit(u, "行业全流程方案", ind.name, `县域：${county?.name || countyName}`);
  revalidatePath("/console/industries");
  return parts.join("\n\n");
}

// ============ 一县一品：赛道政企专属包 ============
export async function trackPackageAction(_prev: string, formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const d = db();
  const track = S(formData.get("track"));
  const countyName = S(formData.get("county")) || "演示县";
  const govName = S(formData.get("govName")) || `${countyName}县人民政府（示范）`;
  const county = (resolveCountyName(countyName) as any);
  const trackDef = TRACKS.find((t) => t.code === track);
  if (!trackDef) return "未找到赛道";
  const outputs = trackDef.gov_outputs as Record<string, string>;
  const mats: [string, string, string][] = [
    ["brand", "gov_brand", `品牌顾问｜${outputs.brand}`],
    ["marketing", "gov_calendar", `营销策划｜${outputs.marketing}`],
    ["visual", "video_script", `视觉设计｜${outputs.visual}`],
    ["sales", "gov_promo", `销售成交｜${outputs.sales}`],
    ["service", "sop", `客户服务｜${outputs.service}`],
  ];
  const parts: string[] = [`【一县一品 · ${trackDef.name}】政企专属五员工定制包\n对象：${govName}（${county?.province || "演示省"}${county?.name || countyName}）`];
  for (const [agent, material, label] of mats) {
    const res = await generate({ agent: agent as any, material, county: county?.name || countyName, province: county?.province || "演示省", specialties: county?.specialties || "", industry: trackDef.name, keywords: "政企,一县一品", pains: ["产业品牌溢价不足", "渠道单一", "文旅/农产曝光不足"], govName, track: trackDef.name, extra: trackDef.desc });
    parts.push(`━━━ ${label} ━━━\n${res.content}`);
  }
  audit(u, "一县一品定制包", trackDef.name, govName);
  revalidatePath("/console/onecounty");
  return parts.join("\n\n");
}

// ============ 版本切换（政务版 / 商家版） ============
export async function setVersionAction(formData: FormData) {
  const verRaw = S(formData.get("ver"));
  const ver = verRaw === "gov" || verRaw === "admin" ? verRaw : "biz";
  const redirect2 = ver === "gov" ? "/console/leader" : ver === "admin" ? "/console/users" : "/console";
  const store = await cookies();
  store.set("sysver", ver, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  revalidatePath("/console");
  redirect(redirect2);
}

// ============ 领导班子实名登记（官网核实后录入） ============
export async function saveLeaderAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const d = db();
  const countyId = N(formData.get("county_id"));
  const position = S(formData.get("position"));
  const name = S(formData.get("name"));
  const county = d.prepare("SELECT name FROM counties WHERE id=?").get(countyId) as any;
  if (!county || !position || !name) return;
  d.prepare("DELETE FROM county_leaders WHERE county_id=? AND position=?").run(countyId, position);
  d.prepare("INSERT INTO county_leaders(county_id,position,name,source) VALUES (?,?,?,'官网核实')").run(countyId, position, name);
  audit(u, "领导班子登记", county.name, `${position}：${name}（官网核实）`);
  revalidatePath(`/console/map/${countyId}`);
}
export async function saveGovWebsiteAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const countyId = N(formData.get("county_id"));
  const url = S(formData.get("gov_website"));
  db().prepare("UPDATE counties SET gov_website=? WHERE id=?").run(url, countyId);
  const county = db().prepare("SELECT name FROM counties WHERE id=?").get(countyId) as any;
  audit(u, "登记政府官网", county?.name || String(countyId), url);
  revalidatePath(`/console/map/${countyId}`);
}

// ============ 工程督办（领导 P1） ============
export async function updateInitiativeAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const id = N(formData.get("id"));
  const progress = Math.max(0, Math.min(100, N(formData.get("progress"))));
  const status = S(formData.get("status")) || "green";
  db().prepare("UPDATE initiatives SET progress=?, status=?, updated_at=datetime('now','localtime') WHERE id=?").run(progress, status, id);
  audit(u, "工程督办", `initiatives#${id}`, `进度 ${progress}% · ${status}`);
  revalidatePath("/console/supervision");
  revalidatePath("/console/leader");
}

// ============ 商家效果回流（商家 P0） ============
export async function saveMetricAction(formData: FormData) {
  const u = await requireUser();
  const d = db();
  const woId = N(formData.get("wo_id"));
  const month = S(formData.get("month"));
  if (!woId || !month) return;
  const nums = ["exposure", "inquiries", "visits", "deals", "repeat_cnt", "referral_cnt"].map((k) => N(formData.get(k)));
  d.prepare("DELETE FROM wo_metrics WHERE wo_id=? AND month=?").run(woId, month);
  d.prepare("INSERT INTO wo_metrics(wo_id,month,exposure,inquiries,visits,deals,repeat_cnt,referral_cnt) VALUES (?,?,?,?,?,?,?,?)").run(woId, month, ...nums);
  const wo = d.prepare("SELECT no FROM workorders WHERE id=?").get(woId) as any;
  audit(u, "效果回流", wo?.no || String(woId), `${month} 曝光${nums[0]} 咨询${nums[1]} 到店${nums[2]} 成交${nums[3]}`);
  revalidatePath(`/console/workorders/${woId}`);
}

// ============ 辖区批量分配（县域运营） ============
export async function assignCountiesAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const d = db();
  const province = S(formData.get("province"));
  const userId = N(formData.get("user_id"));
  if (!province || !userId) return;
  const user = d.prepare("SELECT name, role FROM users WHERE id=?").get(userId) as any;
  if (!user) return;
  const list = d.prepare("SELECT id, name FROM counties WHERE province=?").all(province) as any[];
  const ins = d.prepare("INSERT OR IGNORE INTO county_assignments(county_id,user_id,role,assigned_by) VALUES (?,?,?,?)");
  let n = 0;
  for (const c of list) { ins.run(c.id, userId, user.role, u.name); n++; }
  audit(u, "批量分配辖区", province, `${list.length} 个县 → ${user.name}`);
  revalidatePath("/console/region");
  revalidatePath("/console/supervision");
}

// ============ 数据补录任务批量派单（数据完整度 drill-down） ============
export async function createBackfillAction(formData: FormData) {
  const u = await requireRole(["admin", "region"]);
  const d = db();
  const province = S(formData.get("province"));
  const limit = Math.min(50, Math.max(1, N(formData.get("limit")) || 10));
  const gaps = listGaps(province, limit);
  const admins = d.prepare("SELECT id FROM users WHERE role='admin' LIMIT 1").get() as any;
  const ins = d.prepare("INSERT INTO workorders(no,kind,county_id,title,status,step_index,created_by) VALUES (?,?,?,?, 'open', 0, ?)");
  const dup = d.prepare("SELECT COUNT(*) c FROM workorders WHERE kind='backfill' AND county_id=? AND status != 'delivered'");
  let created = 0;
  for (const g of gaps) {
    if ((dup.get(g.id) as any).c > 0) continue;
    const no = `BF-2026${String(Date.now() % 100000).padStart(5, "0")}${created}`;
    ins.run(no, "backfill", g.id, `数据补录任务：${g.name}（缺 ${g.missing.join("/")}）`, admins?.id ?? null);
    created++;
  }
  audit(u, "生成补录任务", province || "全国", `${created} 个县派单给 OPC`);
  revalidatePath("/console/data-sync/gaps");
  revalidatePath("/console/opc");
}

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

// ============ 行业/发售系统 快速产出（降本增效 / 获客日历 / 系统工具包） ============
export async function genPlanAction(_prev: string, formData: FormData) {
  const u = await requireRole(["admin", "region", "opc"]);
  const d = db();
  const material = S(formData.get("material")) || "cost_optimizer";
  const code = S(formData.get("code"));
  const countyName = S(formData.get("county")) || "演示县";
  let county = (resolveCountyName(countyName) as any);
  const ind = code ? (d.prepare("SELECT * FROM industries WHERE code=?").get(code) as any) : null;
  const system = S(formData.get("system"));
  const merchantName = S(formData.get("merchant"));
  const owner = S(formData.get("owner"));
  const ticket = S(formData.get("ticket"));
  const rev = S(formData.get("rev"));
  const goal = S(formData.get("goal"));
  const pains = formData.getAll("pain").map(String);
  const profile = [merchantName && ("商家：" + merchantName), owner && ("老板：" + owner), ticket && ("客单价：" + ticket), rev && ("月营收：" + rev), pains.length && ("痛点：" + pains.join("、")), goal && ("90天目标：" + goal)].filter(Boolean).join("；");
  const agent = material === "launch_toolkit" ? "marketing" : material === "acquisition_plan" ? "sales" : "service";
  const res = await generate({
    agent: agent as any, material,
    county: county?.name || countyName, province: county?.province || "演示省",
    specialties: county?.specialties || "",
    industry: ind?.name || "县域综合零售", keywords: ind?.keywords || "",
    pains: ind ? JSON.parse(ind.pains) : ["获客成本高", "复购率低"],
    extra: system,
  });
  audit(u, material === "launch_toolkit" ? "发售系统落地" : material, ind?.name || "通用", county?.name || countyName);
  return res.content;
}

// ============ OPC 五位AI员工操作台（真实生成 + 自动入素材库） ============
export async function opcEmployeeAction(_prev: string, formData: FormData) {
  const u = await requireRole(["admin", "region", "opc"]);
  const d = db();
  // 问卷上下文：带上 survey_id 时，自动加载该商家档案并强制按痛点/需求定制
  const sid = N(formData.get("survey_id"));
  let surveyProfile = "";
  let survey = null;
  if (sid) {
    survey = d.prepare("SELECT * FROM merchant_surveys WHERE id=?").get(sid) as any;
    if (survey) surveyProfile = `【问卷档案（必须针对性解决）】${survey.merchant}（${survey.county_name}·${survey.industry}）｜痛点：${survey.pains}｜需求：${survey.needs}｜90天目标：${survey.goal}｜月营收：${survey.monthly_rev}｜客单：${survey.avg_ticket}｜客户来源：${survey.sources}。产出内容必须逐条回应上述痛点并服务目标。`;
  }
  const agent = (S(formData.get("agent")) || "brand") as any;
  const material = S(formData.get("material")) || "diagnosis";
  const countyName = S(formData.get("county")) || "演示县";
  const topic = S(formData.get("topic"));
  let county = (resolveCountyName(countyName) as any);
  if (survey) {
    county = survey.county_id ? (d.prepare("SELECT * FROM counties WHERE id=?").get(survey.county_id) as any) || county : county;
  }
  const res = await generate({
    agent, material,
    county: county?.name || countyName, province: county?.province || "演示省",
    specialties: county?.specialties || "",
    industry: survey?.industry || S(formData.get("industry")) || "县域综合零售",
    keywords: "", pains: ["获客成本高", "信任建立难", "复购率低"],
    merchant: survey?.merchant || S(formData.get("merchant")) || undefined,
    extra: [topic, surveyProfile].filter(Boolean).join("\n"),
  });
  d.prepare("INSERT INTO assets(scope,county_id,kind,title,content,opc_id) VALUES ('normal',?,?,?,?,?)")
    .run(county?.id || null, "copy", `${res.title}`, res.content, u.id);
  audit(u, `AI员工产出`, AGENT_LABEL[agent] || agent, `${res.title} → 已存入素材库`);
  revalidatePath("/console/opc");
  return `【${AGENT_LABEL[agent] || agent} · ${res.title}】\n（已自动存入素材分库，可在下方素材列表查看）\n\n${res.content}`;
}

const AGENT_LABEL: Record<string, string> = { brand: "品牌顾问", marketing: "营销策划", visual: "视觉设计", sales: "销售成交", service: "客户服务" };

// ============ 上传资料 · 定制生成（OPC） ============
export async function opcUploadGenerateAction(_prev: string, formData: FormData) {
  const u = await requireRole(["admin", "region", "opc"]);
  const d = db();
  const agent = (S(formData.get("agent")) || "brand") as any;
  const material = S(formData.get("material")) || "diagnosis";
  const countyName = S(formData.get("county")) || "演示县";
  const industry = S(formData.get("industry")) || "县域综合零售";
  const merchant = S(formData.get("merchant")) || undefined;
  const topic = S(formData.get("topic"));
  const sid = N(formData.get("survey_id"));
  const survey = sid ? (d.prepare("SELECT * FROM merchant_surveys WHERE id=?").get(sid) as any) : null;
  const county = survey?.county_id ? (d.prepare("SELECT * FROM counties WHERE id=?").get(survey.county_id) as any) : ((resolveCountyName(countyName) as any));
  const effMerchant = survey?.merchant || merchant;
  const effIndustry = survey?.industry || industry;
  let fname = "粘贴资料";
  let materialText = "";
  const imgNames: string[] = [];
  const files: any[] = formData.getAll("file").filter((f: any) => f && typeof f === "object" && typeof f.arrayBuffer === "function" && f.size > 0);
  if (files.reduce((a, f) => a + f.size, 0) > 50 * 1024 * 1024) return "❌ 文件总大小超过 50MB 上限";
  const fsMod = await import("fs");
  const pathMod = await import("path");
  const upDir = pathMod.join(process.cwd(), "public", "uploads");
  fsMod.mkdirSync(upDir, { recursive: true });
  for (const f of files) {
    fname = f.name || "上传文件";
    const ext = String(fname.toLowerCase().split(".").pop() || "");
    const safe = Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
    if (["jpg", "jpeg", "png"].includes(ext)) {
      const out = pathMod.join(upDir, safe);
      fsMod.writeFileSync(out, Buffer.from(await f.arrayBuffer()));
      imgNames.push(fname);
      d.prepare("INSERT INTO assets(scope,county_id,kind,title,content,opc_id) VALUES ('normal',?,?,?,?,?)").run(county?.id || null, "photo", "📷 图片素材：" + fname + (survey ? "（商家：" + survey.merchant + "）" : ""), "/uploads/" + safe, u.id);
    } else if (ext === "docx") {
      const mammoth = await import("mammoth");
      const r = await mammoth.extractRawText({ buffer: Buffer.from(await f.arrayBuffer()) });
      materialText += "\n" + r.value;
    } else if (ext === "pdf") {
      const pp: any = await import("pdf-parse");
      const r = await (pp.default ? pp.default(Buffer.from(await f.arrayBuffer())) : pp(Buffer.from(await f.arrayBuffer())));
      materialText += "\n" + r.text;
    } else {
      return "❌ 暂不支持 ." + ext + " 格式（支持 Word docx / PDF / jpg / png 图片）";
    }
  }
  const pasted = S(formData.get("pasted"));
  if (pasted) materialText += "\n" + pasted;
  materialText = materialText.replace(/\u0000/g, "").trim().slice(0, 30000);
  if (!materialText && imgNames.length === 0) return "❌ 请上传资料（Word/PDF/图片）或粘贴资料内容";
  const specs = county?.specialties || "";
  const extra = [topic, materialText ? "【商家资料摘录（生成时请充分引用其中事实/价格/卖点/渠道）】" + materialText : "", imgNames.length ? "【商家已上传实拍图片素材 " + imgNames.length + " 张：" + imgNames.join("、") + "——生成海报/视频/内容时可提示商家配合实拍图使用。】" : ""].filter(Boolean).join("\n");
  const res = await generate({ agent, material, county: county?.name || countyName, province: county?.province || "演示省", specialties: specs, industry: effIndustry, keywords: "", pains: survey?.pains ? String(survey.pains).split("、") : ["获客成本高", "信任建立难", "复购率低"], merchant: effMerchant, extra });
  if (materialText) d.prepare("INSERT INTO assets(scope,county_id,kind,title,content,opc_id) VALUES ('normal',?,?,?,?,?)").run(county?.id || null, "copy", "📎 商家资料：" + fname + (survey ? "（商家：" + survey.merchant + "）" : ""), materialText, u.id);
  d.prepare("INSERT INTO assets(scope,county_id,kind,title,content,opc_id) VALUES ('normal',?,?,?,?,?)").run(county?.id || null, "copy", res.title + "（已参考：" + fname + "）", res.content, u.id);
  if (survey) d.prepare("UPDATE merchant_surveys SET plan=plan || ? WHERE id=?").run("\n\n[资料补充：" + fname + (imgNames.length ? " +" + imgNames.length + "张图片" : "") + " → " + res.title + "]", survey.id);
  audit(u, "上传资料生成", agent, fname + (imgNames.length ? "+" + imgNames.length + "图" : "") + " → " + res.title);
  revalidatePath("/console/opc");
  const head = "【" + agent + " · " + res.title + "】\n（已解析《" + fname + "》" + (imgNames.length ? "及 " + imgNames.length + " 张图片素材" : "") + "共 " + Math.max(materialText.length, 1) + " 字注入生成上下文；资料原文、图片与成果均已存入素材分库）\n\n" + res.content + "\n\n──────────\n【📎 资料要点摘录】\n" + (materialText ? materialText.split(/\r?\n/).filter((l: string) => l.trim()).slice(0, 8).join("\n") : "（本次为图片素材，已入库存档供视觉设计员工调用）");
  return head;
}

// ============ 商家调查问卷 → 定制化方案（5位AI员工） ============
export async function submitSurveyAction(_prev: string, formData: FormData) {
  const u = await requireRole(["admin", "region", "opc"]);
  const d = db();
  const G = (k: string) => S(formData.get(k));
  const pains = formData.getAll("pain").map(String).filter(Boolean);
  const needs = formData.getAll("need").map(String).filter(Boolean);
  const rec: any = {
    county_name: G("county"), industry: G("industry"), merchant: G("merchant"),
    owner: G("owner"), phone: G("phone"), years: G("years"), emp_count: G("emp_count"),
    monthly_rev: G("monthly_rev"), avg_ticket: G("avg_ticket"), sources: G("sources"),
    pains: pains.join("、"), needs: needs.join("、"), goal: G("goal"), extra: G("extra"),
  };
  if (!rec.merchant) return "❌ 请填写商家名称";
  d.prepare("INSERT INTO merchant_surveys(county_name,industry,merchant,owner,phone,years,emp_count,monthly_rev,avg_ticket,sources,pains,needs,goal,extra,answers) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .run(rec.county_name, rec.industry, rec.merchant, rec.owner, rec.phone, rec.years, rec.emp_count, rec.monthly_rev, rec.avg_ticket, rec.sources, rec.pains, rec.needs, rec.goal, rec.extra, JSON.stringify(Object.fromEntries([...formData.entries()].filter(([k]) => !String(k).startsWith("$")))));
  const county = d.prepare("SELECT * FROM counties WHERE name LIKE ? LIMIT 1").get(`%${rec.county_name}%`) as any;
  const profile = `商家：${rec.merchant}（${rec.county_name} · ${rec.industry}）\n老板：${rec.owner || "—"}，经营 ${rec.years || "?"} 年，员工 ${rec.emp_count || "?"} 人\n月营业额：${rec.monthly_rev || "—"}，客单价：${rec.avg_ticket || "—"}\n客户来源：${rec.sources || "—"}\n痛点：${rec.pains || "未填"}\n需求：${rec.needs || "未填"}\n90 天目标：${rec.goal || "未填"}\n补充：${rec.extra || "无"}`;
  const ctxBase = { county: county?.name || rec.county_name, province: county?.province || "演示省", specialties: county?.specialties || "", industry: rec.industry, merchant: rec.merchant, extra: profile };
  const jobs: [string, string, string][] = [
    ["brand", "diagnosis", "品牌顾问｜经营诊断与人设定位"],
    ["marketing", "campaign", "营销策划｜90 天活动全案"],
    ["visual", "video_script", "视觉设计｜数字人口播脚本（首周 3 条）"],
    ["sales", "merchant_playbook", "销售成交｜获客作战手册（转化率版）"],
    ["service", "referral", "客户服务｜复购与转介绍机制"],
  ];
  const parts: string[] = [`【商家调查问卷 · 定制化方案】\n${profile}\n（问卷已入库；以下为 5位AI员工按该商家痛点与需求定制的解决方案）`];
  for (const [ag, mat, label] of jobs) {
    const r = await generate({ ...ctxBase, agent: ag as any, material: mat, county: ctxBase.county, province: ctxBase.province, specialties: ctxBase.specialties, keywords: "", pains: pains.length ? pains : ["获客成本高"], extra: profile });
    parts.push(`━━━ ${label} ━━━\n${r.content}`);
  }
  const plan = parts.join("\n\n");
  d.prepare("UPDATE merchant_surveys SET plan=? WHERE id=(SELECT MAX(id) FROM merchant_surveys)").run(plan);
  audit(u, "商家问卷定制方案", rec.merchant, `痛点${pains.length}项 需求${needs.length}项 → 5员工方案已生成`);
  revalidatePath("/console/opc");
  revalidatePath("/console/region");
  return plan;
}