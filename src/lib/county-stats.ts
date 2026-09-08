// 县域实时数据洞察：从 1836 档案库实时计算竞争力坐标
import { db } from "./db";

export interface CountyStats {
  nationalTotal: number;
  nationalRank: number;
  nationalPercentile: number;
  provinceTotal: number;
  provinceRank: number;
  provinceAvgGdp: number;
  regionTotal: number;
  regionRank: number;
  gradeAvgGdp: number;
  gradeDist: { g: string; c: number }[];
  computedAt: string;
}

export function computeCountyStats(county: any): CountyStats {
  const d = db();
  const one = (sql: string, ...args: any[]) => (d.prepare(sql).get(...args) as any)?.c ?? 0;
  const avg = (sql: string, ...args: any[]) => (d.prepare(sql).get(...args) as any)?.a ?? 0;
  const nationalTotal = one("SELECT COUNT(*) c FROM counties");
  const nationalRank = one("SELECT COUNT(*)+1 c FROM counties WHERE gdp_yi > ?", county.gdp_yi);
  const provinceTotal = one("SELECT COUNT(*) c FROM counties WHERE province=?", county.province);
  const provinceRank = one("SELECT COUNT(*)+1 c FROM counties WHERE province=? AND gdp_yi > ?", county.province, county.gdp_yi);
  const provinceAvgGdp = avg("SELECT ROUND(AVG(gdp_yi),1) a FROM counties WHERE province=?", county.province);
  const region = county.region || "华中";
  const regionTotal = one("SELECT COUNT(*) c FROM counties WHERE region=?", region);
  const regionRank = one("SELECT COUNT(*)+1 c FROM counties WHERE region=? AND gdp_yi > ?", region, county.gdp_yi);
  const gradeAvgGdp = avg("SELECT ROUND(AVG(gdp_yi),1) a FROM counties WHERE econ_grade=?", county.econ_grade);
  const gradeDist = (d.prepare("SELECT econ_grade g, COUNT(*) c FROM counties GROUP BY econ_grade ORDER BY g").all() as any[])
    .map((r) => ({ g: r.g, c: r.c }));
  return {
    nationalTotal, nationalRank,
    nationalPercentile: nationalTotal ? Math.round(((nationalTotal - nationalRank) / nationalTotal) * 100) : 0,
    provinceTotal, provinceRank, provinceAvgGdp,
    regionTotal, regionRank, gradeAvgGdp, gradeDist,
    computedAt: new Date().toLocaleString("zh-CN"),
  };
}
