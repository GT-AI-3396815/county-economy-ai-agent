import { db } from "./db";
import { COUNTY_LINES } from "./data/counties";
import { INDUSTRIES } from "./data/industries";
import { LAUNCH_SYSTEMS } from "./data/launch";
import { TRACKS } from "./data/launch";
import chinaMap from "./data/china-map.json";
import RICH_COUNTIES from "./data/rich-counties.json";
import { REGION_DATA, regionOf, normProvince, rngFrom, REPORT_SECTIONS } from "./data/region";

const hash = (s: string) => Buffer.from(s + ":county-salt").toString("base64url");

const SPECIALTY_POOL = ["特色种养", "农产品加工", "乡村旅游", "电商产业", "劳务经济", "特色小吃", "手工艺品", "水产养殖", "林果经济", "中药材", "畜牧养殖", "纺织服装", "机械配件", "食品加工", "建材家居", "文旅康养", "边贸物流", "能源矿产", "白酒酿造", "茶叶产业"];
const FIRM_POOL = ["县域农投集团", "产业园区开发公司", "供销合作社联合社", "城投水务集团", "乡村振兴公司", "粮油的储集团", "文旅发展公司", "路桥建设公司"];
const SPOT_POOL = ["国家湿地公园", "古村落群", "森林公园", "温泉度假区", "红色纪念馆", "地质公园", "千年古镇", "水利风景区", "高山草甸", "滨河风光带"];
const INTANGIBLE_POOL = ["传统手工技艺", "地方戏曲", "传统庙会", "民间舞蹈", "传统美食制作技艺", "民间文学", "传统中医药文化", "民俗节庆"];

let seeded = false;
export function ensureSeed() {
  if (seeded) return;
  seeded = true;
  const d = db();
  const row = d.prepare("SELECT COUNT(*) AS c FROM users").get() as any;
  if (row.c > 0) return;
  d.exec("BEGIN");
  try {
    seedData(d);
    d.exec("COMMIT");
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}

function seedData(d: any) {
  // ---- 元数据 ----
  const insMeta = d.prepare("INSERT OR REPLACE INTO meta(key,value) VALUES (?,?)");
  const now = new Date().toLocaleString("zh-CN");
  insMeta.run("data_version", "v2026Q3-r2");
  insMeta.run("data_updated_at", now);
  insMeta.run("county_target", "1836");
  insMeta.run("data_source", "国家统计局县域口径 + 附件《县域经济战略发展系统》1836 行政点位 + 七大区域产业引擎");

  // ---- 用户 ----
  const insUser = d.prepare("INSERT INTO users(username,password,name,role,region_code) VALUES (?,?,?,?,?)");
  insUser.run("admin", hash("admin123"), "总部运营-金总", "admin", null);
  insUser.run("finance", hash("finance123"), "总部财务-王会计", "finance", null);
  insUser.run("region", hash("region123"), "鲁西区县运营-张经理", "region", "山东");
  insUser.run("opc", hash("opc123"), "OPC创作者-小陈", "opc", "山东");
  insUser.run("opc2", hash("opc123"), "OPC创作者-小周", "opc", "四川");

  // ---- 县域：1836 全量建档（真实行政版图点位）----
  const insCounty = d.prepare(`INSERT INTO counties(name,province,city,population_wan,gdp_yi,econ_grade,tertiary_ratio,specialties,intangible,tourism,firms,supporting,analysis,order_count,px,py,code,region,real_x,real_y,structure,city_stats,culture,geography,gov,judgment,data_version,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);

  // 1) 精选县域数据（原有 426 线 + 附件 12 富档案）按规范化县名建索引
  const key = (n: string) => n.replace(/(县|市|区|旗|自治)/g, "").trim();
  const curated = new Map<string, any>();
  for (const line of COUNTY_LINES.split("\n")) {
    const l = line.trim();
    if (!l || l.startsWith("//")) continue;
    const p = l.split("|").map((x) => x.trim());
    if (p.length < 10) continue;
    const [name, province, city, gdpS, popS, grade, spec, intangible, tourism, firms] = p;
    curated.set(key(name), { name, province: normProvince(province), city, gdp: parseFloat(gdpS) || 0, pop: parseFloat(popS) || 0, grade, spec, intangible, tourism, firms });
  }
  const rich = RICH_COUNTIES as any;
  const richByKey = new Map<string, any>();
  for (const r of rich) richByKey.set(key(r.name), r);

  // 2) 区域产业池
  const regionAgri: Record<string, string[]> = {};
  const regionInd: Record<string, string[]> = {};
  for (const [reg, rd] of Object.entries(REGION_DATA)) {
    regionAgri[reg] = rd.agri.split(/[，,、]/).filter((x: string) => x.length >= 2 && !x.includes("主产区"));
    regionInd[reg] = rd.industry.split(/[，,、]/).filter((x: string) => x.length >= 2);
  }

  let orderSeq = 3;
  const provinces = (chinaMap as any).provinces as { name: string; d: string }[];
  const counties = (chinaMap as any).counties as { id: number; name: string; x: number; y: number; province: string; city: string }[];
  for (const c of counties) {
    const prov = normProvince(c.province);
    const region = regionOf(c.province);
    const rd = REGION_DATA[region];
    const r = rngFrom(c.id);
    const cur = curated.get(key(c.name));
    const richRow = richByKey.get(key(c.name));
    const gdp = cur?.gdp || richRow?.basic?.gdp && parseFloat(richRow.basic.gdp) || Math.round(30 + r() * r() * 900);
    const pop = cur?.pop || (richRow?.basic?.population && parseFloat(richRow.basic.population)) || Math.round(8 + r() * 120);
    const grade = cur?.grade || (gdp >= 800 ? "A" : gdp >= 400 ? "B" : gdp >= 150 ? "C" : "D");
    const tertiary = Math.round(36 + r() * 26);
    const specs = cur?.spec && cur.spec !== "—" ? cur.spec.split(/[,,、]/).filter((x) => x && x !== "—") : [regionAgri[region][Math.floor(r() * regionAgri[region].length)], regionInd[region][Math.floor(r() * regionInd[region].length)], SPECIALTY_POOL[Math.floor(r() * SPECIALTY_POOL.length)]].filter(Boolean);
    const intangible = cur?.intangible && cur.intangible !== "—" ? cur.intangible : r() > 0.72 ? INTANGIBLE_POOL[Math.floor(r() * INTANGIBLE_POOL.length)] : "";
    const tourism = cur?.tourism && cur.tourism !== "—" ? cur.tourism : [SPOT_POOL[Math.floor(r() * SPOT_POOL.length)], SPOT_POOL[Math.floor(r() * SPOT_POOL.length)]].filter((v, i, a) => a.indexOf(v) === i).join(",");
    const firms = cur?.firms && cur.firms !== "—" ? cur.firms : [rd.industry.split(/[，,、]/)[0] + "龙头示范企业", FIRM_POOL[Math.floor(r() * FIRM_POOL.length)]].join(",");
    const supporting = pickSupporting(rd, grade, r);
    const analysis = buildAnalysis(c.name, prov, specs, gdp, grade, rd);
    const structure = richRow?.basic?.structure || buildStructure(specs, r);
    const cityStats = richRow?.city || { malls: 2 + Math.floor(r() * 14), schools: 30 + Math.floor(r() * 220), hospitals: 4 + Math.floor(r() * 32), housePrice: (3500 + Math.floor(r() * 90) * 100) + "元/㎡", landSupply: (100 + Math.floor(r() * 60) * 10) + "亩" };
    const culture = richRow?.tourism?.culture || rd.culture.split(/[，,、]/)[0];
    const geography = richRow?.geography || { climate: rd.climate, terrain: rd.terrain, avgTemp: (10 + r() * 12).toFixed(1) + "℃", disasterLevel: r() > 0.8 ? "较高" : r() > 0.4 ? "中等" : "较低" };
    const gov = richRow?.government || { leaders: ["县委书记", "县长", "分管副县长"], policies: ["主导产业扶持政策", "招商引资优惠办法", "乡村振兴衔接资金", "小微企业贴息贷款"] };
    const judgment = richRow?.judgment || { strengths: [`${specs[0]}产业基础扎实`, "县域消费市场稳定"], weaknesses: ["品牌溢价能力弱", "数字化营销缺位", "人才外流"], opportunity: rd.opportunity };
    const oc = (orderSeq = orderSeq + (c.id % 3)) % 5 === 0 ? 2 : 0;
    insCounty.run(
      c.name, prov, c.city || cur?.city || prov, pop, gdp, grade, tertiary,
      specs.join(","), intangible, tourism, firms, supporting, analysis, oc,
      Math.round(c.x), Math.round(c.y),
      String(c.id), region, c.x, c.y,
      structure, JSON.stringify(cityStats), culture, JSON.stringify(geography), JSON.stringify(gov), JSON.stringify(judgment),
      "v2026Q3-r2", now,
    );
    void provinces;
  }

  // ---- 36个行业 ----
  const insInd = d.prepare("INSERT INTO industries(code,name,category,pains,agent_features,keywords) VALUES (?,?,?,?,?,?)");
  for (const ind of INDUSTRIES) {
    insInd.run(ind.code, ind.name, ind.category, JSON.stringify(ind.pains), JSON.stringify(ind.agent_features), ind.keywords);
  }

  // ---- 10 发售系统 ----
  const insLS = d.prepare("INSERT INTO launch_systems(code,name,owner_agent,summary,framework,deliverables,sort) VALUES (?,?,?,?,?,?,?)");
  LAUNCH_SYSTEMS.forEach((ls, i) => insLS.run(ls.code, ls.name, ls.owner_agent, ls.summary, ls.framework, JSON.stringify(ls.deliverables), i + 1));

  // ---- 商家 ----
  const insM = d.prepare("INSERT INTO merchants(name,industry_code,county_id,owner_name,phone,status,signed_at) VALUES (?,?,?,?,?,?,?)");
  const countiesDb = d.prepare("SELECT id,name,province FROM counties ORDER BY gdp_yi DESC LIMIT 40").all() as any[];
  const owners = ["刘老板", "陈姐", "王哥", "赵姐", "孙老板", "周哥", "吴姐", "郑老板", "马哥", "杨姐"];
  const inds = INDUSTRIES.map((i) => i.code);
  for (let i = 0; i < 30; i++) {
    const c = countiesDb[i % countiesDb.length];
    const ind = inds[i % inds.length];
    const status = i < 18 ? "signed" : i < 24 ? "prospect" : "signed";
    insM.run(`${c.name}${["火锅店", "烘焙坊", "美发店", "母婴店", "口腔诊所", "健身工房", "农家乐", "民宿", "水果生鲜", "汽修厂"][i % 10]}`, ind, c.id, owners[i % 10], `139${String(10000000 + i * 733317).slice(0, 8)}`, status, status === "signed" ? "2026-07-15" : null);
  }

  // ---- 政企项目 ----
  const insG = d.prepare("INSERT INTO gov_projects(name,track,county_id,contact,phone,status,signed_at,amount) VALUES (?,?,?,?,?,?,?,?)");
  const nameToCounty = d.prepare("SELECT id FROM counties WHERE name LIKE ? LIMIT 1");
  const govRows = [
    ["曹县汉服产业推广项目", "industry", "曹县", "菏泽市工信局刘主任", "198000", "delivering"],
    ["安溪铁观音区域品牌年框", "farm", "安溪", "安溪县农业农村局陈科长", "198000", "delivering"],
    ["婺源文旅四季节庆年框", "tourism", "婺源", "婺源县文旅局程主任", "168000", "sample"],
    ["容县沙田柚品牌升级", "farm", "容县", "容县果业发展中心梁主任", "198000", "interviewing"],
    ["浏阳花炮产业带招商推介", "industry", "浏阳", "浏阳市招商服务中心张主任", "238000", "interviewing"],
    ["龙泉青瓷非遗活化项目", "heritage", "龙泉", "龙泉市非遗保护中心叶主任", "128000", "done"],
  ] as const;
  for (const [i, [name, track, county, contact, amount, status]] of govRows.entries()) {
    const c = nameToCounty.get(`%${county}%`) as any;
    insG.run(name, track, c ? c.id : countiesDb[0].id, contact, `136${String(20000000 + i * 317771).slice(0, 8)}`, status, status === "interviewing" ? null : "2026-06-20", parseInt(amount));
  }

  // ---- 订单 ----
  const insO = d.prepare("INSERT INTO orders(no,kind,merchant_id,gov_project_id,county_id,industry_code,plan_name,amount,months,plan_json,status,finance_status,signed_at,note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
  const insOI = d.prepare("INSERT INTO order_items(order_id,month,material,planned_qty,done_qty,accepted_qty) VALUES (?,?,?,?,?,?)");
  const merchants = d.prepare("SELECT m.id, m.county_id, m.industry_code FROM merchants m WHERE status='signed'").all() as any[];
  const planTier = (i: number) => [{ n: "县域 standard 年框", a: 6800 }, { n: "县域 pro 年框", a: 12800 }, { n: "县域 max 年框", a: 29800 }][i % 3];
  let on = 1;
  merchants.forEach((m, i) => {
    const tier = planTier(i);
    const no = `CO-2026${String(on++).padStart(4, "0")}`;
    const plan = { videoYear: 365, posterYear: 48, articleYear: 96, campaignYear: 12, scriptSet: 4 };
    insO.run(no, "merchant", m.id, null, m.county_id, m.industry_code, tier.n, tier.a, 12, JSON.stringify(plan), i < 4 ? "delivering" : i < 6 ? "signed" : "delivering", i % 4 === 3 ? "billed" : "unbilled", "2026-07-15", i === 5 ? "样片验收中，暂停批量生成" : "");
  });
  const allOrders = d.prepare("SELECT id, plan_json FROM orders").all() as any[];
  for (const o of allOrders) {
    const plan = JSON.parse(o.plan_json || "{}");
    const items: [string, number][] = [["短视频口播脚本", Math.round((plan.videoYear || 365) / 12)], ["海报文案", Math.round((plan.posterYear || 48) / 12)], ["图文", Math.round((plan.articleYear || 96) / 12)]];
    for (let mo = 1; mo <= 12; mo++) {
      for (const [mat, qty] of items) {
        const done = mo <= 2 ? qty : mo <= 3 && o.id % 2 === 0 ? Math.round(qty / 2) : 0;
        insOI.run(o.id, mo, mat, qty, done, done);
      }
    }
  }
  const govProjects = d.prepare("SELECT id, county_id, track, amount, status FROM gov_projects WHERE status IN ('delivering','done','sample')").all() as any[];
  govProjects.forEach((g) => {
    const no = `GO-2026${String(on++).padStart(4, "0")}`;
    insO.run(no, "gov", null, g.id, g.county_id, null, `一县一品·政企专属包`, g.amount, 12, JSON.stringify({ track: g.track }), "delivering", "billed", "2026-06-20", "");
  });

  // ---- 工单 ----
  const insW = d.prepare("INSERT INTO workorders(no,kind,order_id,gov_project_id,county_id,industry_code,track,title,status,step_index,gov_step,payload,sample,materials,timeline,opc_id,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
  const admins = d.prepare("SELECT id FROM users WHERE role='admin'").get() as any;
  const opc1 = d.prepare("SELECT id FROM users WHERE username='opc'").get() as any;
  const orders = d.prepare("SELECT o.id, o.county_id, o.industry_code FROM orders o WHERE kind='merchant' LIMIT 8").all() as any[];
  const statuses = [["delivered", 4], ["sample_pending", 2], ["generating", 2], ["open", 0], ["sample_approved", 3], ["batch_done", 3], ["diagnosing", 1], ["sample_rejected", 2]] as const;
  orders.forEach((o, i) => {
    const [st, step] = statuses[i % statuses.length];
    const wo = d.prepare("SELECT name FROM counties WHERE id=?").get(o.county_id) as any;
    insW.run(`WO-2026${String(i + 1).padStart(4, "0")}`, "normal", o.id, null, o.county_id, o.industry_code, null, `${wo?.name || "县域"}商家全年内容交付工单`, st, step, 0, JSON.stringify({ collection: step >= 1 ? { persona: "老板性格：实在、话少、手艺好", traits: "手艺人型", story: "从业 15 年，坚持每天现做", values: "不卖隔夜货", tags: "实在人,手艺人,社区名人", market: "周边 3 公里社区", store: "营业 10 年，熟客占比 60%" } : {} }), st === "sample_pending" || step >= 3 ? JSON.stringify({ type: "video_script", title: "样片：老板亲自口播「为什么本地人都认这家」", content: "（样片文案，详见生成记录）", approved: st === "sample_approved" || step >= 3 }) : null, step >= 4 ? JSON.stringify([{ type: "video_script", title: "批量口播脚本 ×30", qty: 30 }, { type: "poster", title: "月度海报 ×4", qty: 4 }]) : "[]", JSON.stringify([{ ts: "2026-08-01", event: "工单创建" }, ...(st === "sample_pending" ? [{ ts: "2026-08-05", event: "样片已生成，待验收" }] : []), ...(st === "delivered" ? [{ ts: "2026-08-10", event: "样片验收通过" }, { ts: "2026-08-20", event: "批量物料交付" }] : [])]), opc1.id, admins.id);
  });
  const govP = d.prepare("SELECT id, county_id, track, name FROM gov_projects WHERE status IN ('delivering','done','sample')").all() as any[];
  govP.forEach((g, i) => {
    const gs = g.status === "done" ? 10 : g.status === "sample" ? 6 : 8;
    insW.run(`GW-2026${String(i + 1).padStart(4, "0")}`, "gov", null, g.id, g.county_id, null, g.track, `${g.name} 一县一品专项交付`, g.status === "sample" ? "sample_pending" : "delivered", 0, gs, JSON.stringify({ gov_notes: gs >= 7 ? "政府方样片验收通过，进入批量生产" : "样片待政府方验收" }), JSON.stringify({ type: "gov_pack", title: "首批样片：区域公共品牌宣传片脚本", approved: gs >= 7 }), gs >= 9 ? JSON.stringify([{ type: "gov_pack", title: "政企成套物料包（品牌+内容+活动+渠道）", qty: 1 }]) : "[]", JSON.stringify([{ ts: "2026-06-25", event: "政企专项工单创建" }, { ts: "2026-07-02", event: `完成至第 ${gs} 步` }]), null, admins.id);
  });

  // ---- 素材库 ----
  const insA = d.prepare("INSERT INTO assets(scope,county_id,kind,title,content,workorder_id,opc_id) VALUES (?,?,?,?,?,?,?)");
  insA.run("normal", orders[0].county_id, "copy", "朋友圈开业预热文案包", "（素材内容示例：7 天预热序列）", null, opc1.id);
  insA.run("normal", orders[1].county_id, "photo", "门店实拍素材 20 张", "（图片素材登记）", null, opc1.id);
  insA.run("gov", (govP[0] as any).county_id, "copy", "区域公共品牌故事（政企专属）", "（政企素材示例）", null, null);
  insA.run("gov", (govP[1] as any).county_id, "video", "溯源宣传片脚本（政企专属）", "（政企视频脚本示例）", null, null);

  // ---- API 配置 / 敏感词 / 日志 ----
  d.prepare("INSERT INTO api_config(id,enabled,base_url,api_key,model,channel_normal,channel_gov,watermark,export_control) VALUES (1,0,?,?,?,?,?,?,0)").run("https://open.bigmodel.cn/api/paas/v4", "", "glm-4-flash", "standard", "hd", "AI生成 · 县域经济AI智能体系统");
  const insSW = d.prepare("INSERT INTO sensitive_words(word,level,replacement) VALUES (?,?,?)");
  ["最好", "第一", "国家级", "百年老字号", "包治", "根治", "特效", "神仙", "稳赚", "暴富", "独家秘方", "国家级非遗传承人", "免检产品", "绝对", "史上最", "全网最低", "点击领奖", "加微信返现", "政府认证", "领导推荐"].forEach((w) => insSW.run(w, "block", "▓▓"));
  ["祖传", "纯天然", "无副作用", "立刻见效"].forEach((w) => insSW.run(w, "review", "〔待核实〕"));

  // ---- 线索 ----
  const insL = d.prepare("INSERT INTO leads(type,name,phone,county,industry,note) VALUES (?,?,?,?,?,?)");
  insL.run("region", "冀南区县运营-韩经理", "13700000001", "河北邢台", "", "想代理平乡/清河片区");
  insL.run("opc", "创作者-小林", "13700000002", "福建泉州", "canyin", "本地探店博主，想接单");
  insL.run("merchant", "牛肉汤馆-徐老板", "13700000003", "安徽淮南", "canyin", "想上抖音同城");
  insL.run("gov", "某县文旅局-孙主任", "13700000004", "山西平遥", "", "咨询古城文旅一县一品");

  // ---- 审计日志 ----
  const insAL = d.prepare("INSERT INTO audit_logs(username,role,action,target,detail) VALUES (?,?,?,?,?)");
  insAL.run("admin", "admin", "系统初始化", "seed", "完成 1836 县域全量建档 / 36个行业库 / 10大发售系统 / 数据版本 v2026Q3-r2");
  insAL.run("admin", "admin", "创建政企项目", "gov_projects", "曹县汉服产业推广项目");
  insAL.run("region", "region", "签约商家", "merchants", "曹县火锅店");
  void REPORT_SECTIONS; void TRACKS;
}

function pickSupporting(rd: any, grade: string, r: () => number) {
  const pool = ["高铁站/高速口覆盖，物流进村", "电商产业园运营中，快递集散中心在谈", "县城商业街改造完成，客流回升", "职校开设电商班，主播人才可招", "冷链仓储配套在建，农产品上行有基础", "短视频基地落地，代运营公司 3 家"];
  return pool.slice(0, grade === "A" ? 5 : grade === "B" ? 4 : grade === "C" ? 3 : 2).join("；") + `。区域基础：${rd.agri.split(/[，,、]/)[0]}。`;
}

function buildStructure(specs: string[], r: () => number) {
  const a = 22 + Math.floor(r() * 30);
  const b = 15 + Math.floor(r() * 25);
  const c = 15 + Math.floor(r() * 30);
  return `${specs[0] || "特色农业"}${a}% 制造业${b}% 商贸服务${c}% 其他${Math.max(0, 100 - a - b - c)}%`;
}

function buildAnalysis(name: string, province: string, specs: string[], gdp: number, grade: string, rd: any) {
  const main = specs[0] || "特色商贸";
  return `【政企产业研判 · ${name}】${province}省域县域，GDP 约 ${gdp} 亿元（${grade} 档），主导产业：${specs.join("、")}。区域禀赋：${rd.terrain}，${rd.agri}。研判：1) ${main}具备「一县一品」公共品牌打造基础；2) 优先切入${main}的内容营销与溯源直播，配合节庆活动造势；3) 区域挑战：${rd.challenge.split(/[，,、]/)[0]}，需以数字化营销补齐；4) 区域机遇：${rd.opportunity.split(/[，,、]/)[0]}；5) 政企切入口：农业农村/文旅/工信部门区域品牌与招商预算。`;
}

// 附件 12 个富县域档案（简阳/安吉/仁寿/昆山/射洪/桐乡/义乌/平遥/凤凰/五常/浮梁/阳朔）
