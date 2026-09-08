// 全局类型定义
export type Role = "admin" | "finance" | "region" | "opc";

export interface SessionUser {
  id: number;
  username: string;
  name: string;
  role: Role;
  region_code: string | null;
}

export interface County {
  id: number;
  name: string;
  province: string;
  city: string;
  population_wan: number;
  gdp_yi: number;
  econ_grade: "A" | "B" | "C" | "D";
  tertiary_ratio: number; // 三产占比 %
  specialties: string; // 逗号分隔物产/产业
  intangible: string; // 非遗
  tourism: string; // 文旅景点
  firms: string; // 龙头企业
  supporting: string; // 城市配套
  analysis: string; // 政企产业研判
  order_count: number;
  px: number; // 示意地图坐标
  py: number;
}

export interface Industry {
  id: number;
  code: string;
  name: string;
  category: string;
  pains: string; // JSON array 县域痛点
  agent_features: string; // JSON {brand:[],marketing:[],visual:[],sales:[],service:[]}
  keywords: string;
}

export const AGENT_KEYS = ["brand", "marketing", "visual", "sales", "service"] as const;
export type AgentKey = (typeof AGENT_KEYS)[number];

export const AGENTS: Record<AgentKey, { name: string; title: string; color: string; desc: string; systems: string }> = {
  brand: {
    name: "品牌顾问",
    title: "首席品牌官",
    color: "indigo",
    desc: "人品合一 · 直觉人设：把老板本人打造成本地名人IP，解决县城「信任浓度」问题。",
    systems: "人品合一、直觉人设",
  },
  marketing: {
    name: "营销策划",
    title: "首席增长官",
    color: "emerald",
    desc: "必买序列 · 势能打造 · 批量成交：按熟人社会节奏聚客、养客、促成交，让复购与转介绍成为增长主引擎。",
    systems: "必买序列、势能打造、批量成交",
  },
  visual: {
    name: "视觉设计",
    title: "IP运营官",
    color: "violet",
    desc: "IP运营系统：对接光体API，数字人口播视频、海报、门店物料批量生产。",
    systems: "IP运营",
  },
  sales: {
    name: "销售成交",
    title: "首席成单官",
    color: "amber",
    desc: "流量线索 · 高客单解决方案：从内容评论到进店到成交的全链路话术。",
    systems: "流量线索、高客单方案",
  },
  service: {
    name: "客户服务",
    title: "首席体验官",
    color: "rose",
    desc: "批量交付系统：老客复购、转介绍、社群运营，让1个客户带来3个客户。",
    systems: "批量交付",
  },
};

// 静态类名映射（Tailwind 需要完整类名字面量）
export const AGENT_STYLES: Record<AgentKey, { chip: string; badge: string }> = {
  brand: { chip: "bg-indigo-100 text-indigo-700", badge: "bg-indigo-50 text-indigo-700" },
  marketing: { chip: "bg-emerald-100 text-emerald-700", badge: "bg-emerald-50 text-emerald-700" },
  visual: { chip: "bg-violet-100 text-violet-700", badge: "bg-violet-50 text-violet-700" },
  sales: { chip: "bg-amber-100 text-amber-700", badge: "bg-amber-50 text-amber-700" },
  service: { chip: "bg-rose-100 text-rose-700", badge: "bg-rose-50 text-rose-700" },
};

// 套餐定义
export const PLANS = [
  { n: "县域 standard 年框", a: 6800, p: { videoYear: 365, posterYear: 48, articleYear: 96, campaignYear: 12, scriptSet: 4 } },
  { n: "县域 pro 年框", a: 12800, p: { videoYear: 365, posterYear: 60, articleYear: 120, campaignYear: 24, scriptSet: 6 } },
  { n: "县域 max 年框", a: 29800, p: { videoYear: 365, posterYear: 96, articleYear: 240, campaignYear: 36, scriptSet: 12 } },
];

// 工单普通链路 5 步
export const NORMAL_STEPS = ["采集", "诊断", "生成", "验收", "交付"] as const;

// 交付物料类型
export const MATERIAL_TYPES: Record<string, string> = {
  video_script: "短视频口播脚本",
  moments: "朋友圈文案序列",
  poster: "海报文案",
  campaign: "活动全案",
  scripts: "成交话术库",
  faq: "FAQ问答库",
  diagnosis: "经营诊断报告",
  manual: "获客手册",
  referral: "转介绍方案",
  gov_brand: "公共品牌定位方案",
  gov_calendar: "全年活动日历",
  gov_pack: "政企成套物料包",
  gov_promo: "招商推介方案",
  county_report: "县域战略分析报告",
  merchant_playbook: "商家获客作战手册",
  cost_optimizer: "降本增效方案",
  acquisition_plan: "30天获客作战日历",
  launch_toolkit: "发售系统落地工具包",
  sop: "交付SOP",
};

export const ORDER_STATUS: Record<string, string> = {
  draft: "待签约",
  signed: "已签约",
  delivering: "交付中",
  suspended: "暂停",
  done: "已完成",
  terminated: "已终止",
};

export const WO_STATUS: Record<string, string> = {
  open: "待采集",
  diagnosing: "诊断中",
  generating: "生成中",
  sample_pending: "样片待验收",
  sample_rejected: "样片已驳回",
  sample_approved: "样片已通过",
  batch_done: "批量生产完成",
  accepted: "已验收",
  delivered: "已交付",
};
