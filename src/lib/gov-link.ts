// 县政府官网核实链接：官网直填优先，否则提供搜索引擎核实链接
import { db } from "./db";

export function govLinks(county: { id: number; name: string; gov_website?: string }) {
  const q = encodeURIComponent(`${county.name}人民政府 领导之窗 现任领导`);
  return {
    official: county.gov_website || "",
    search: `https://www.bing.com/search?q=${q}`,
    verify: `https://www.bing.com/search?q=${encodeURIComponent(county.name + "县人民政府网站")}`,
  };
}

export function getLeaders(countyId: number) {
  return db().prepare("SELECT * FROM county_leaders WHERE county_id=? ORDER BY id").all(countyId) as any[];
}
