// 县域数据缺口 + 对标县智能推荐
import { db } from "./db";

export interface CountyGap {
  id: number; name: string; province: string; code: string;
  missing: string[];
  score: number; // 缺失越多分越高（越需要补录）
}

const FIELD_DEFS: { key: string; label: string; test: (c: any) => boolean }[] = [
  { key: "specialties", label: "物产/产业", test: (c) => !c.specialties },
  { key: "firms", label: "龙头企业", test: (c) => !c.firms },
  { key: "intangible", label: "非遗资源", test: (c) => !c.intangible },
  { key: "tourism", label: "文旅景点", test: (c) => !c.tourism },
  { key: "analysis", label: "产业研判", test: (c) => !c.analysis },
  { key: "gov_website", label: "政府官网", test: (c) => !c.gov_website },
  { key: "geography", label: "地理气候", test: (c) => !c.geography || c.geography === "{}" },
  { key: "city_stats", label: "城市配套", test: (c) => !c.city_stats || c.city_stats === "{}" },
];

export function getCountyGaps(county: any): string[] {
  return FIELD_DEFS.filter((f) => f.test(county)).map((f) => f.label);
}

export function listGaps(province: string, limit: number): CountyGap[] {
  const d = db();
  const rows = (province
    ? d.prepare("SELECT * FROM counties WHERE province=? ORDER BY gdp_yi ASC").all(province)
    : d.prepare("SELECT * FROM counties ORDER BY gdp_yi ASC").all()) as any[];
  return rows
    .map((c) => {
      const missing = getCountyGaps(c);
      return { id: c.id, name: c.name, province: c.province, code: c.code, missing, score: missing.length };
    })
    .filter((g) => g.missing.length > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function gapStats() {
  const d = db();
  const rows = d.prepare("SELECT * FROM counties").all() as any[];
  let clean = 0, minor = 0, major = 0;
  for (const c of rows) {
    const n = getCountyGaps(c).length;
    if (n === 0) clean++;
    else if (n <= 2) minor++;
    else major++;
  }
  return { clean, minor, major };
}

// 对标县智能推荐：同省同评级 + 产业相似度 + GDP 接近度
export function recommendPeers(county: any, top = 3) {
  const d = db();
  const all = d.prepare("SELECT * FROM counties WHERE id != ?").all(county.id) as any[];
  const mySpecs = new Set((county.specialties || "").split(/[,,、]/).filter(Boolean));
  const myGdp = Math.max(county.gdp_yi, 1);
  const scored = all.map((o) => {
    let score = 0;
    const reasons: string[] = [];
    if (o.province === county.province) { score += 3; reasons.push("同省"); }
    else if (o.region === county.region) { score += 1.2; reasons.push(`同${county.region}大区`); }
    if (o.econ_grade === county.econ_grade) { score += 2; reasons.push(`同${county.econ_grade}档`); }
    const oSpecs = (o.specialties || "").split(/[,,、]/).filter(Boolean);
    const overlap = oSpecs.filter((s) => mySpecs.has(s)).length;
    if (overlap) { score += overlap * 1.5; reasons.push(`产业交集：${oSpecs.filter((s) => mySpecs.has(s)).join("/")}`); }
    const ratio = Math.max(o.gdp_yi, 1) / myGdp;
    const proximity = Math.max(0, 1 - Math.abs(Math.log(ratio)) / 2.3);
    score += proximity * 2;
    if (proximity > 0.7) reasons.push("GDP 体量接近");
    return { county: o, score: Math.round(score * 10) / 10, reasons };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, top);
}
