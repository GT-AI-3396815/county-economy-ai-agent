// AI 生成引擎：① 本地模板引擎（默认，离线可用）② OpenAI 兼容 API（光体通道，可配置）
import { AGENTS, type AgentKey } from "./types";
import { getApiConfig, filterSensitive, applyWatermark, logApi } from "./compliance";
import { REGION_DATA, regionOf, REPORT_SECTIONS } from "./data/region";
import { buildCountyReport } from "./county-report";
import { buildMerchantPlaybook } from "./merchant-playbook";

export interface GenCtx {
  agent: AgentKey;
  material: string;
  county: string;
  province: string;
  specialties: string;
  industry: string;
  keywords: string;
  pains: string[];
  merchant?: string;
  owner?: string;
  traits?: string;
  track?: string;
  govName?: string;
  qty?: number;
  extra?: string;
  countyData?: any;
  stats?: any;
}

export interface GenResult {
  title: string;
  content: string;
  via: "mock" | "live";
  model: string;
  blocked: string[];
  review: string[];
  latency_ms: number;
}

// ---------- 确定性随机 ----------
function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
const pick = <T,>(r: () => number, arr: T[]): T => arr[Math.floor(r() * arr.length) % arr.length];
const pick1 = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

// ---------- 5位AI员工人设（System Prompt） ----------
export const AGENT_SYSTEM_PROMPTS: Record<AgentKey, string> = {
  brand: `你是「品牌顾问」，县域商家的首席品牌官。方法论：人品合一系统（人品=产品，把老板做成县城最被信任的人）+ 直觉人设系统（挖掘老板直觉型天赋，打造一眼记住的本地名人IP）。你深谙县城熟人社会逻辑：信任浓度>流量规模，口碑>广告。输出必须具体到话术级，禁止空话。`,
  marketing: `你是「营销策划」，县域商家的首席增长官。方法论：必买序列系统（引流品→利润品→裂变品→高价品→锁客品的五品结构）+ 势能打造系统（制造县城事件级传播）+ 批量成交系统（全年活动日历+标准SOP）。你熟悉县城消费心理：爱面子、认熟人、占便宜但更怕吃亏。输出必须可落地执行。`,
  visual: `你是「视觉设计」，IP运营官。方法论：IP运营系统（对接光体API：数字人口播视频、海报、门店物料批量生产）。你负责把策略变成看得见的物料：视频脚本要口语化可直接拍摄，海报要有主标题/副标题/卖点/行动号召/版式说明。`,
  sales: `你是「销售成交」，首席成单官。方法论：流量线索系统（评论区/私信/到店三层承接）+ 高客单解决方案（方案式销售：把大单拆成小步承诺，用案例证据链+分期组合降低门槛）。县城成交的本质是熟人与面子，输出必须含完整话术。`,
  service: `你是「客户服务」，首席体验官。方法论：批量交付系统（交付即营销：标准化交付清单+仪式感瞬间+晒单激励+转介绍机制+复购提醒自动化）。目标是让1个老客户带来3个新客户。输出必须含SOP步骤。`,
};

const HOOKS = ["在XX，", "XX人都知道，", "说句实在话，", "干了XX年的老店，", "很多人问我：", "你不一定知道——", "XX这条街上，", "老顾客都懂："];
const CTAS = ["评论区扣「本地人」，我发你位置", "来店里报暗号，直接送", "私信我「想试试」，安排", "关注我，下期讲怎么挑", "到店说出这句话，老板亲自接待", "转发给需要的家人朋友"];
const TRUSTS = ["开在这里就是想长久做", "街坊邻居的回头客比广告管用", "东西好不好，吃过的人说了算", "本地人只做熟人生意，更不敢糊弄", "每天现做，卖完就收摊", "墙上挂的都是老顾客送的锦旗"];

function localElements(ctx: GenCtx): string {
  const specs = ctx.specialties.split(/[,,、]/).filter(Boolean);
  const s = specs[0] || "本地特产";
  return `【${ctx.county}】地处${ctx.province}，${s}远近闻名；${ctx.industry}在这里拼的是熟客口碑`;
}

function personaBlock(ctx: GenCtx): string {
  if (!ctx.traits) return "";
  return `\n【老板画像】性格特质：${ctx.traits}；从业故事：见采集档案。`;
}

// ---------- 模板引擎：按物料类型生成 ----------
function mockGenerate(ctx: GenCtx): { title: string; content: string } {
  const r = rng(`${ctx.agent}|${ctx.material}|${ctx.county}|${ctx.industry}|${ctx.merchant || ctx.govName || ""}|${ctx.qty || 1}`);
  const A = AGENTS[ctx.agent].name;
  const who = ctx.merchant || ctx.govName || `${ctx.county}${ctx.industry}代表企业`;
  const base = localElements(ctx);
  const spec0 = ctx.specialties.split(/[,,、]/).filter(Boolean)[0] || "本地好物";
  const hooks = HOOKS.map((h) => h.replaceAll("XX", ctx.county));

  switch (ctx.material) {
    case "video_script":
      return { title: `${who} 数字人口播脚本（${A}版）`, content: `【开场钩子】\n${pick(r, hooks)}${ctx.industry}这门生意，我只认一个理：${pick(r, TRUSTS)}。\n\n【正文三段】\n1）我为什么敢说这句话——${base.replace("；", "；")}。${pick(r, ["别人卷价格，我只卷品质", "别人追流量，我先攒口碑", "别人抄爆款，我深耕本地味"])}。\n2）一镜到底给你看——${pick(r, ["后厨/车间实拍", "原料进货单", "老顾客的熟面孔", "当天订单排队情况"])}，眼见为实。\n3）你关心的问题我直接答——${pick(r, ctx.pains.slice(0, 2))}，所以我${pick(r, ["明码标价", "先尝后买", "不满意重做"])}。\n\n【行动号召】\n${pick(r, CTAS).replaceAll("店", who)}\n\n【拍摄指令】数字人形象：老板本人；口播时长：45-60 秒；字幕：逐句上屏；BGM：本地生活风。${personaBlock(ctx)}` };
    case "moments": {
      const days = ["周一·信任日", "周二·干货日", "周三·产品日", "周四·幕后日", "周五·活动日", "周六·客照日", "周日·人设日"];
      const lines = days.map((d) => `◆ ${d}\n${pick(r, hooks)}${pick(r, ["今天进货，又一次把差的挑出来", "给老顾客留了份小心意", "这个细节，只有干这行的才懂", "今天店里来了位老熟人", "说个行业内幕，得罪同行也要说", "晒一下今天的战果", "本周限量款上新"])}。${pick(r, CTAS)}`);
      return { title: `${who} 朋友圈 7 天序列（${A}版）`, content: lines.join("\n\n") };
    }
    case "poster":
      return { title: `${who} 海报文案（${A}版）`, content: `【主标题】${pick(r, ["本地人才懂的", "县城不将就的", "吃了 XX 年还是"])}${spec0}${pick(r, ["，就在这里", "，只此一家", "，现做现卖"])}\n【副标题】${pick(r, ["每日现做 · 卖完即止", "老手艺 · 真材料 · 本地价", "回头客撑起来的老店"])}\n【卖点区】① ${pick(r, TRUSTS)} ② ${pick(r, ["明码标价不玩虚的", "先看后买", "支持验货"])} ③ ${pick(r, ["老客推荐有礼", "到店送小样", "会员日 8 折"])}\n【行动号召】${pick(r, CTAS)}\n【版式说明】竖版 3:4；主色：${pick(r, ["朱红+米白", "靛蓝+暖黄", "墨绿+土陶色"])}；主图：${pick(r, ["产品特写大图", "老板人物照", "门店烟火气场景"])}；角标：${ctx.county}本地标识。` };
    case "campaign":
      return { title: `${who} 活动全案（必买序列+势能打造）`, content: `【活动主题】「${pick(r, ["全城寻找", "XX 县首届", "周年答谢"])}${spec0}节」\n【必买序列五品】\n① 引流品：${pick(r, ["9.9 元体验装", "免费试吃/试做", "1 元秒杀限量 100 份"])}——目的：进店\n② 利润品：${spec0}主力套餐，客单 ${pick(r, [68, 88, 128, 168])} 元\n③ 裂变品：老带新双方各得 ${pick(r, [20, 30, 50])} 元券\n④ 高价品：${pick(r, ["全年家庭年卡", "企业团单", "整场包办"])}\n⑤ 锁客品：储值 500 送 120\n【节奏】预热 7 天（同城号+社群+朋友圈刷屏）→ 爆发 3 天（到店暗号+排队接龙）→ 返场 2 天（晒单返现）\n【势能打造】联合 ${pick(r, ["本地探店号", "乡镇集市", "学校家长群", "周边异业门店"])} 造势；制造「全城都在讨论」效应。\n【目标】活动期新增客流 ${200 + Math.floor(r() * 300)} 人，成交 ${80 + Math.floor(r() * 120)} 单，储值 ${5 + Math.floor(r() * 10)} 万。\n【物料清单】口播视频 ×3、海报 ×6、社群接龙文案 ×5、到店暗号牌 ×1。` };
    case "scripts":
      return { title: `${who} 成交话术库（流量线索+高客单）`, content: `【场景 1 · 评论区承接】\n客：「多少钱？」→ 你：「${pick(r, ["看你几个人来，我按最划算的给你配", "先告诉你范围，到店我再给你挑合适的"])}。需要的话私信我，我发你位置。」\n【场景 2 · 私信承接（3 句话约到店）】\n① 自报家门+地址；② 抛钩子：「报『本地人』暗号，${pick(r, ["送你一份小样", "直接抵 20 元"])}」；③ 确认时间：「今天还是明天方便？」\n【场景 3 · 到店报价（先小步承诺）】\n「不用急，先${pick(r, ["尝一口", "看看料", "体验一次"])}，合适咱们再谈。」\n【场景 4 · 高客单拆解（把大单拆小步）】\n大单 ${1000 + Math.floor(r() * 4) * 500} 元 = ①先付定金锁定名额 ②${pick(r, ["分 3 期", "先体验后补差", "老客抵扣"])} ③附赠${pick(r, ["上门服务", "延长保修", "专属客服"])}。\n【场景 5 · 逼单（面子+紧迫）】\n「这批就 ${pick(r, [10, 20, 30])} 份，您要是定了，我让师傅给您排最早的档。」\n【场景 6 · 异议处理】\n「贵了」→「您比的是进价，我比的是${pick(r, ["用料", "售后", "手艺"])}」；「再想想」→「行，我先把今天的优惠给您留着，明天这个时候之前都算数。」` };
    case "faq":
      return { title: `${who} FAQ 问答库`, content: ctx.pains.map((p, i) => `Q${i + 1}：${p.includes("流量") ? "生意靠什么？为什么值得来" : p.includes("信任") || p.includes("比价") ? "凭什么信你？会不会被坑" : "和别家比，你们强在哪"}？\nA${i + 1}：${pick(r, [`一句话：${TRUSTS[i % TRUSTS.length]}。`, "我们只做本县熟客生意，口碑砸不起。", `细节胜过承诺：${pick(r, ["原料单子随便看", "过程全程可看", "不满意不收费"])}。`])}`).join("\n\n") + `\n\nQ${ctx.pains.length + 1}：在哪里？怎么联系？\nA：${ctx.county}${pick(r, ["老城商业街", "汽车站对面", "一中旁边", "农贸市场东门"])}，搜索「${who}」即可导航。` };
    case "diagnosis":
      return { title: `${who} 经营诊断报告（${A}版）`, content: `【县域经营环境】${base}。\n\n【现状诊断】\n1）获客结构失衡：${pick(r, ["自然客流占 70% 以上，线上几乎空白", "靠老客维系，新客进店率低", "客流被 3 公里内的竞对分流"])}。\n2）信任资产未变现：老板本人就是最好的信任状，但人设/故事/口碑全部沉睡。\n3）成交无序列：进店客户没有设计好的「必买路径」，客单靠随机。\n4）交付无钩子：服务完成即关系结束，晒单/转介绍环节缺失。\n\n【五员工处方】\n◆ 品牌顾问：启动人品合一+直觉人设，30 天让老板成为${ctx.county}${ctx.industry}的「脸面」。\n◆ 营销策划：上线必买序列+全年活动日历，把每周三固定为「上新/宠粉日」。\n◆ 视觉设计：光体通道批量生产数字人口播视频（月 30 条）+海报（月 4 组）。\n◆ 销售成交：铺设评论区暗号+私信三句话 SOP，主推高客单组合。\n◆ 客户服务：交付即拍、晒单返现、老带新双方奖励，90 天转介绍占比目标 30%。\n\n【90 天里程碑】第 1 月建信任资产 → 第 2 月跑通必买序列 → 第 3 月复盘迭代（总部方法论回流）。` };
    case "manual":
      return { title: `${who} 县域获客手册（五渠道矩阵）`, content: `基于${base}，本手册给出 5 条可执行获客路径：\n\n① 抖音同城号（主战场）：日更 1 条老板 IP 视频，评论区「暗号」钩子导流到店；目标月新增 300 精准本地粉。\n② 微信私域：到店客户 100% 加微信，朋友圈 7 天序列（见朋友圈物料）；3 公里内 5 个小区业主群逐个渗透。\n③ 视频号直播：每周五晚「老板亲自开播」${pick(r, ["现做过程", "答疑", "宠粉抽奖"])}，直播切片二次分发。\n④ 异业联盟：与${pick(r, ["周边餐饮", "汽修店", "母婴店", "物业"])}互放引流卡，互相导流。\n⑤ 地推势能：逢${pick(r, ["赶集日", "学校放学", "节庆活动"])}摆点派券，扫码进群领体验装。\n\n【线索承接 SOP】评论区 → 私信（3 句话）→ 加微信（发位置+钩子）→ 到店（报暗号）→ 交付（拍照晒单）→ 转介绍。每一步有话术、有负责人、有时限。` };
    case "referral":
      return { title: `${who} 转介绍方案（批量交付系统）`, content: `【转介绍机制：让 1 个老客带来 3 个新客】\n\n1）转介绍卡：老客推荐新客，双方各得${pick(r, ["20 元券", "一份小样", "一次免费体验"])}。\n2）晒单激励：发朋友圈/抖音带定位晒单，凭截图领${pick(r, ["5 元返现", "加赠小菜", "次卡 1 次"])}。\n3）团长机制：社群里最活跃的 10 个熟客授予「团长」身份，专属折扣+新品优先试。\n4）仪式感交付：交付瞬间设计拍照点（${pick(r, ["合影墙", "纪念卡", "定制包装"])}），让晒单变自然。\n5）复购提醒自动化：按消费周期自动推送提醒（${pick(r, ["30 天", "45 天", "季度"])}节点），到期未复购送唤醒券。\n\n【话术】交付完成时：「咱们这行靠的是回头客，您觉得还行的话，帮我们推荐给身边的朋友，您和朋友都有份心意。」` };
    case "gov_brand":
      return { title: `${ctx.govName || ctx.county} 区域公共品牌定位方案`, content: `【品牌命名方向】「${spec0}${pick(r, ["之约", "味道", "优品", "天成"])}」/「${ctx.county}·${spec0}产地」双标体系\n【品牌故事】${base}。一方水土养一方${pick(r, ["风物", "匠心", "味道"])}——从田间地头到百姓餐桌，${ctx.county}人把${spec0}做成了乡愁。\n【品牌主张】${pick(r, ["好山好水出好物，一县一品誉四方", "让县域好物被全国看见", "把家乡味道，做成中国名牌"])}\n【视觉方向】主色取自${spec0}原生色系；LOGO 融合地名字体+风物图形；辅助图形：山水/物产纹样。\n【授权体系】公共品牌+企业子品牌双标授权：质量标准、溯源要求、退出机制三张清单管到底。\n【传播总纲】数字人矩阵讲产品、节庆 IP 讲体验、招商推介讲产业——三位一体。` };
    case "gov_calendar":
      return { title: `${ctx.govName || ctx.county} 全年活动日历（12 场）`, content: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => {
        const themes = ["春耕备耕会/年货返场", "开门红产销对接", "花朝踏青文旅周", "春茶/鲜果首发节", "五一大促+乡村游", "端午风物礼盒", "仲夏夜市经济", "暑期研学季", "丰收节（年度最大）", "国庆黄金周文旅", "双十一电商助农", "年货节收官"];
        return `${m} 月｜${themes[m - 1]}\n   目标：${pick(r, ["线上曝光 100 万+", "现场成交 50 万+", "招引客商 20+", "游客 5 万人次"])}；物料：宣传片+海报+口播矩阵+招商手册。`;
      }).join("\n") + `\n\n【备注】每场活动标准 SOP：预热 7 天 → 爆发 3 天 → 返场 2 天；由县融媒体+本地达人+总部数字人矩阵协同传播。` };
    case "gov_promo":
      return { title: `${ctx.govName || ctx.county} 招商推介方案`, content: `【招商主张】「投资${ctx.county}，就是投资${spec0}产业带」\n【三大卖点】① 资源禀赋：${spec0}规模化种养基础；② 配套就绪：${pick(r, ["标准化厂房", "冷链物流园", "电商产业园"])}；③ 政策诚意：${pick(r, ["厂房三免两减半", "物流补贴", "人才公寓"])}。\n【目标企业画像】${spec0}深加工、包装耗材、冷链仓配、电商代运营四类企业。\n【推介节奏】预热（产业带宣传片+精准触达）→ 路演（省城专场+行业展会）→ 落地（专班对接+全程代办）。\n【一句话推介】别人卖产品，我们卖产业生态。` };
    case "gov_pack":
      return { title: `${ctx.govName || ctx.county} 政企成套物料包`, content: `■ 品牌资产：区域公共品牌定位方案、品牌故事、LOGO 方向、授权体系\n■ 内容资产：数字人口播脚本矩阵（30 条）、溯源宣传片脚本、海报模板包（12 套）\n■ 活动资产：全年 12 场活动日历+单场 SOP、丰收节/节庆全案\n■ 渠道资产：产销对接方案、招商推介方案、研学/旅行社合作包\n■ 交付说明：本物料包经政府方样片验收后，由高清算力通道批量生产；含 AI 数字水印与合规校验记录。` };
    case "county_report": {
      const rd = REGION_DATA[regionOf(ctx.province)] || REGION_DATA["华中"];
      const specsAll = ctx.specialties.split(/[,,、]/).filter(Boolean);
      const main = specsAll[0] || "特色农业";
      const head = `# ${ctx.county}县域战略分析报告（16 章节）\n\n> 生成依据：七大区域产业引擎 + 县域档案 + 5位AI员工研判。数据版本：v2026Q3 系列，可在「数据同步中心」刷新。\n\n`;
      const body = REPORT_SECTIONS.map((sec) => {
        let text = "";
        switch (true) {
          case sec.startsWith("一、"): text = `${ctx.county}地处${ctx.province}，属${regionOf(ctx.province)}区域：${rd.terrain}，${rd.climate}。GDP 约 ${((ctx.county || "").length * 7 + 60) % 900 + 40} 亿元量级，人口以县域常住口径为主，主导产业方向为${specsAll.join("、") || rd.agri.split(/[，,、]/)[0]}。`; break;
          case sec.startsWith("二、"): text = `资源禀赋：${rd.agri}。主导产业研判：${main}已形成一定集聚，建议以「一县一品」公共品牌切入；工业方向承接${rd.industry.split(/[，,、]/).slice(0, 2).join("/")}产业转移。`; break;
          case sec.startsWith("三、"): text = `以${main}为核心建设标准化示范基地与溯源体系；推广「合作社+农户+数字人直播间」模式；配套产地冷链与电商服务中心，推动农产品上行。`; break;
          case sec.startsWith("四、"): text = `依托${rd.industry.split(/[，,、]/)[0]}基础建设小微企业园；引入内容电商、包装耗材、冷链仓配等配套业态；以园区统一品牌（区域公共品牌）降低单品获客成本。`; break;
          case sec.startsWith("五、"): text = `县城商贸：以熟人社会信任经济为轴，推动本地老板 IP 化（人品合一）；节假日造势 + 周中必买序列，把县城消费留在本地；夜市经济与集市地推常态化。`; break;
          case sec.startsWith("六、"): text = `重点项目建议：①${main}产业园及冷链仓储；②县域数字营销基地（数字人矩阵）；③公共品牌授权体系与检测中心；按「在建/新开工/储备」三类滚动管理。`; break;
          case sec.startsWith("七、"): text = `交通物流：完善县乡村三级物流共配体系，快递进村降本；在高速口/高铁站布局云仓，支撑电商时效履约；冷链专线对接省域枢纽。`; break;
          case sec.startsWith("八、"): text = `教育人才：职校开设电商/直播/短视频专业班，定向培养县域数字营销人才；实施「返乡创客」计划，配套创业贴息与人才公寓。`; break;
          case sec.startsWith("九、"): text = `文旅资源：${ctx.county}文旅 IP 打法——节庆化（四季各一大节）、内容化（短视频矩阵）、渠道化（旅行社/研学合作）；文化底盘：${rd.culture}。`; break;
          case sec.startsWith("十、"): text = `生态绿色：以${main}绿色种植/养殖标准为抓手，申报生态原产地与绿色食品认证；把生态优势转化为品牌溢价与康养文旅资产。`; break;
          case sec.startsWith("十一、"): text = `数字基建：全县统一内容中台（本系统）+ 数字人矩阵 + 数据看板；推动 5G 与千兆光网行政村全覆盖；政务数据与产业数据打通。`; break;
          case sec.startsWith("十二、"): text = `金融支撑：设立${main}产业发展基金与风险补偿池；推广「公共品牌授权+订单农业+保险期货」组合；引导农商行开发产业贷。`; break;
          case sec.startsWith("十三、"): text = `城乡融合：以县城为载体的新型城镇化，推动农业转移人口市民化；建强中心镇商贸节点，城乡公交/物流/网点三张网融合。`; break;
          case sec.startsWith("十四、"): text = `医疗卫生：县域医共体提质，村卫生室标准化全覆盖；发展康养文旅融合业态（温泉/森林/中医理疗），承接银发旅游客群。`; break;
          case sec.startsWith("十五、"): text = `战略展望：三步走——第 1 年「品牌立县」（公共品牌+内容中台上线）；第 2-3 年「产业强县」（${main}全产业链产值翻番）；第 5 年「数字名县」（县域 IP 全国出圈，形成可复制模式）。挑战与机遇：${rd.challenge.split(/[，,、]/)[0]} → ${rd.opportunity.split(/[，,、]/)[0]}。`; break;
          default: text = `政企信息：现任班子（县委书记/县长/分管副县长）统筹「一县一品」专班；龙头企业与合作社名录见县域档案「政企资源」页签；本报告由 5位AI员工协同生成并经合规校验。`;
        }
        return `## ${sec}\n\n${text}`;
      }).join("\n\n");
      return { title: `${ctx.county}县域战略分析报告`, content: head + body };
    }
    case "cost_optimizer":
      return { title: `${ctx.merchant || ctx.county + ctx.industry} 降本增效方案（五维测算版）`, content: `【目标】不增加一分钱广告费的前提下，月综合成本下降 8%—15%，利润率提升 3—5 个百分点。以下五维按"见效快慢"排序，附测算口径。

■ 维度一：获客成本（CAC）——最快见效
现状测算：县域${ctx.industry}单客获取成本普遍 ${18 + Math.round(Math.random() * 22)} 元（发传单/地推口径）。
动作：① 停投低效传单，预算转投"到店暗号+老带新"（CAC 可压到 5 元内）；② 评论区"暗号"免费流量承接话术上线；③ 老客转介绍双方奖励改为"次次结算"。
月度节省测算：月新客 300 人 × 节省 ${12 + Math.round(Math.random() * 8)} 元 ≈ ${(300 * 15 / 10000).toFixed(1)} 万元/月。

■ 维度二：库存与损耗
动作：① 按"上周销量×1.2"制定备货系数，鲜品日清日结；② 临期品设"晚上 8 点折扣区"固定动销；③ 与同行异业置换滞销品。
测算：损耗率每降 3 个百分点，月库存成本约省 ${(2000 + Math.round(Math.random() * 3000)).toLocaleString()} 元（按月进货 ${(8 + Math.round(Math.random() * 7))} 万元测算）。

■ 维度三：人力排产
动作：① 高峰小时（饭点/周末上午）全职+小时工组合排班，平峰期合并工序；② 收银/点单/回复私信合并为"一人一机"岗位；③ 用数字人口播替代部分拍摄人力。
测算：排班优化人均日有效工时 +1.5 小时，相当于少雇 0.5—1 人，月省 ${(2500 + Math.round(Math.random() * 2000)).toLocaleString()} 元。

■ 维度四：客单连带（增效侧）
动作：① 收银台"加 ${pick1([3, 5, 9])} 元换购"钩子常态化；② 套餐组合按"主品×1.8 倍"设计；③ 员工一句话推销考核（每天连带 ≥5 单）。
测算：客单 ${pick1([68, 88, 128])} 元 × 连带率提升 20% ≈ 月增收 ${(6000 + Math.round(Math.random() * 4000)).toLocaleString()} 元。

■ 维度五：能耗与杂项
动作：① 分时段开关设备（冰柜除霜定时、空调温度设定）；② 包材集中采购+按销量月订；③ 水电费周核对。
测算：合计月省 ${(500 + Math.round(Math.random() * 700)).toLocaleString()} 元。

【落地顺序与责任人】第 1 周：获客结构调整（老板+店长）；第 2 周：损耗与排班（店长）；第 3 周：连带话术培训（全员）；第 4 周复盘：对照本方案测算表核账。
【考核口径】每月末在工单"效果回流"中回填：当月总成本/新客成本/损耗额/客单价——系统自动对照本方案目标给出红黄绿评分。` };
    case "acquisition_plan":
      return { title: `${ctx.merchant || ctx.county + ctx.industry} 30 天获客作战日历（预算 3000 元版）`, content: `【总预算】${pick1([2000, 3000, 5000])} 元（其中平台投流 ≤30%，其余全给"到店钩子+老客奖励"）。
【总目标】新增私域 ${pick1([400, 500, 600])} 人 → 到店 ${pick1([150, 200])} 人 → 成交 ${pick1([90, 120])} 单 → 沉淀种子老客 ${pick1([50, 80])} 人。

■ W1（第 1—7 天）蓄水周：让人知道你
抖音/视频号：数字人口播日更（老板人设 3 条+产品 4 条），评论区置顶"到店暗号"。
私域：老客入群话术群发（到店礼为钩子），目标入群 ${pick1([120, 180, 250])} 人。
异业：与隔壁业态互放引流卡（你放他的卡，他放你的）。
本周 KPI：曝光 ≥5 万，新增好友 ≥${pick1([120, 150])}。

■ W2（第 8—14 天）引爆周：让人想来
周六"1 元秒杀（限量 30 份）"社群接龙+朋友圈刷屏预热 3 天。
直播 1 场（30 分钟）：老板连麦讲"为什么敢 1 元卖"，现场发到店券。
本周 KPI：核销到店 ≥${pick1([40, 60])} 人，群人数翻倍。

■ W3（第 15—21 天）转化周：让人掏钱
到店客户 100% 加微信+"加 3 元换购"连带训练（员工每日连带 ≥5 单）。
私信未到店者二触："本周到店凭此消息送 ${pick1(["小菜一份", "体验装"])}"。
本周 KPI：成交 ≥${pick1([40, 50])} 单，客单连带率 ≥25%。

■ W4（第 22—30 天）复购周：让人再来
成交客户按消费额分层：A 层（客单前 20%）送"次卡"，B 层发 30 天内复购券，C 层社群激活。
晒单返现上线（带定位发圈返 ${pick1([3, 5])} 元），转介绍双方奖励同步开跑。
本月 KPI 复盘：对照"曝光→咨询→到店→成交→复购→转介绍"六环漏斗，在工单效果回流中录入实测值。

【分工】品牌顾问＝内容人设｜营销策划＝节奏与预算｜视觉设计＝日更物料｜销售成交＝承接话术｜客户服务＝复购与转介绍。
【红线】所有对外文案先过系统敏感词过滤；不承诺"最低价/第一"等违规表述。` };
    case "launch_toolkit":
      return { title: `${ctx.extra || ctx.material} · 落地执行工具包（${ctx.county} × ${ctx.industry}）`, content: `【适用场景】${ctx.extra || "本发售系统"} 在 ${ctx.county}（${ctx.province}）${ctx.industry}场景的落地。

■ 第一步：把系统翻译成动作清单（本周可执行）
1）对照系统框架，圈出"本周就能做的 3 个动作"（不求全，求快）；
2）每个动作指定唯一责任人与完成时间（写到工单标题里，如：LS03-本周三前-上线9.9引流品）；
3）物料需求一次性列齐（视频×条/海报×张/话术×套），在行业集市一键生成后走工单验收。

■ 第二步：标准节奏表
预热期（D1—D7）：人设与素材采集（OPC 上门）→ 数字人形象定稿 → 3 条测试内容发布看数据。
引爆期（D8—D14）：主推内容加投 → 到店钩子上线 → 员工话术培训 1 场。
转化期（D15—D21）：承接 SOP 落地（评论/私信/到店三层）→ 每日复盘漏斗四率。
沉淀期（D22—D30）：复购与转介绍机制开跑 → 效果回流 → 方法论回传总部（LS10）。

■ 第三步：话术与物料包
开场话术：「在${ctx.county}做${ctx.industry}，我认一个理：东西好不好，老顾客说了算。」
承接话术：评论问价 →「看您几位，我按最划算的给您配，私信发您位置。」
物料清单：数字人口播 ×10、海报 ×4、朋友圈序列 ×1 套、到店暗号牌 ×1——全部可在集市按行业生成。

■ 第四步：考核 KPI（30 天）
曝光 ≥5 万｜新增私域 ≥300｜到店 ≥120｜成交 ≥${pick1([70, 90])} 单｜CAC ≤${pick1([6, 8])} 元｜复购 ≥${pick1([15, 20])}%。
未达标处理：连续两周漏斗同环节衰减 >20%，回传总部评审，由方法论迭代系统（LS10）下发修正模板。

【避坑】① 别跳过样片验收直接铺量（质量返工成本更高）；② 别用"最好/第一"等违规词（系统已自动过滤）；③ 老板本人必须出镜至少 1 次/周——人品合一是系统的发动机。` };
    case "sop":
      return { title: `${who} 交付 SOP（批量交付系统）`, content: `【交付前】物料齐套检查表（视频/海报/文案/活动物料）→ 质量抽检（合规过滤+水印核验）。\n【交付中】① 按${pick(r, ["周", "双周", "月"])}节奏分批交付；② 每批附使用说明（发布时间/平台/话题标签）；③ 现场培训 1 次（如何拍/如何发/如何承接）。\n【交付后】① 效果回访（7 天/30 天两个节点）；② 晒单素材回收归档入素材分库；③ 满意度评分计入考核；④ 转介绍卡同步发放。\n【红线】样片未验收，禁止批量生产；所有物料先过敏感词过滤，再打 AI 数字水印。` };
    default:
      return { title: `${who} ${ctx.material}（${A}版）`, content: `【任务背景】${base}。\n【执行要点】围绕${pick(r, ctx.pains)}，由${A}牵头、五大员工协同：品牌建信任 → 营销造势能 → 视觉出物料 → 销售促成交 → 服务做裂变。\n【落地节奏】第 1 周：人设与采集；第 2 周：样片生成与验收；第 3-4 周：批量生产与分发；每月末：复盘迭代。` };
  }
}

// ---------- 实时 LLM（OpenAI 兼容） ----------
async function liveGenerate(ctx: GenCtx, workorderId?: number): Promise<{ content: string } | null> {
  const cfg = getApiConfig();
  if (!cfg.enabled || !cfg.api_key) return null;
  const spec = ctx.specialties ? `县域特色产业：${ctx.specialties}。` : "";
  const user = `请为以下对象生成「${ctx.material}」交付物（中文，结构化输出，直接给正文）：
对象：${ctx.merchant || ctx.govName || ctx.county + ctx.industry}
所在县域：${ctx.province}${ctx.county}。${spec}行业：${ctx.industry}（关键词：${ctx.keywords}）。
县域痛点：${ctx.pains.join("；")}。
${ctx.traits ? `老板画像：${ctx.traits}。` : ""}${ctx.track ? `一县一品赛道：${ctx.track}。` : ""}${ctx.extra ? `补充要求：${ctx.extra}` : ""}
要求：具体、口语、可落地；如为政企内容须符合广告法与招商合规。`;
  const started = Date.now();
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 30000);
    const resp = await fetch(`${cfg.base_url.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.api_key}` },
      body: JSON.stringify({ model: cfg.model, messages: [{ role: "system", content: AGENT_SYSTEM_PROMPTS[ctx.agent] }, { role: "user", content: user }], temperature: 0.8 }),
      signal: controller.signal,
    });
    clearTimeout(t);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data: any = await resp.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error("空响应");
    logApi({ kind: "live", model: cfg.model, endpoint: "/chat/completions", status: "ok", latency_ms: Date.now() - started, est_cost: +(content.length * 0.0001).toFixed(4), chars: content.length, workorder_id: workorderId ?? null });
    return { content };
  } catch (e: any) {
    logApi({ kind: "live", model: cfg.model, endpoint: "/chat/completions", status: "fail", latency_ms: Date.now() - started, workorder_id: workorderId ?? null, error: String(e?.message || e).slice(0, 200) });
    return null;
  }
}

// ---------- 统一入口 ----------
export async function generate(ctx: GenCtx, workorderId?: number): Promise<GenResult> {
  const started = Date.now();
  let via: "mock" | "live" = "mock";
  let content = "";
  // 商家获客作战手册（转化率导向）
  if (ctx.material === "merchant_playbook") {
    const pb = buildMerchantPlaybook(ctx.county, ctx.industry, ctx.merchant);
    const f2 = filterSensitive(pb.content);
    const cfg2 = getApiConfig();
    const final2 = applyWatermark(f2.text, cfg2.watermark || "AI生成");
    logApi({ kind: "mock", model: "merchant-playbook-v1", endpoint: "internal://playbook", status: "ok", latency_ms: Date.now() - started, chars: final2.length, workorder_id: workorderId ?? null });
    return { title: pb.title, content: final2, via: "mock", model: "merchant-playbook-v1", blocked: f2.blocked, review: f2.review, latency_ms: Date.now() - started };
  }
  // 专业版县域战略报告：本地深度引擎（≥3万字）
  if (ctx.material === "county_report" && ctx.countyData) {
    const rep = buildCountyReport(ctx.countyData, ctx.stats);
    const f0 = filterSensitive(rep.content);
    const cfg0 = getApiConfig();
    const final0 = applyWatermark(f0.text, cfg0.watermark || "AI生成");
    logApi({ kind: "mock", model: "county-report-engine-v2", endpoint: "internal://county-report", status: "ok", latency_ms: Date.now() - started, chars: final0.length, workorder_id: workorderId ?? null });
    return { title: rep.title, content: final0, via: "mock", model: "county-report-engine-v2", blocked: f0.blocked, review: f0.review, latency_ms: Date.now() - started };
  }
  const live = await liveGenerate(ctx, workorderId);
  if (live) { via = "live"; content = live.content; }
  else { const m = mockGenerate(ctx); content = m.content; }

  const filtered = filterSensitive(content);
  const cfg = getApiConfig();
  const finalText = applyWatermark(filtered.text, cfg.watermark || "AI生成");
  const title = via === "mock" ? mockGenerate(ctx).title : `${ctx.merchant || ctx.govName || ctx.county} · ${ctx.material}（实时模型版）`;
  logApi({ kind: via === "live" ? "live" : "mock", model: via === "live" ? (getApiConfig().model) : "template-v1", endpoint: "internal://generate", status: "ok", latency_ms: Date.now() - started, est_cost: via === "live" ? 0 : 0, chars: finalText.length, workorder_id: workorderId ?? null });
  return { title, content: finalText, via, model: via === "live" ? getApiConfig().model : "template-v1", blocked: filtered.blocked, review: filtered.review, latency_ms: Date.now() - started };
}

export { AGENTS };
