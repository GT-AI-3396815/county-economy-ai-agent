// 全局县域查询助手：1836 全量
import { db } from "./db";

let _all: { id: number; name: string; province: string; city: string }[] | null = null;

export function allCounties() {
  if (!_all) {
    _all = db().prepare("SELECT id, name, province, city FROM counties ORDER BY province, gdp_yi DESC").all() as any[];
  }
  return _all;
}

export function resolveCountyName(name: string) {
  const n = name.trim();
  if (!n) return null;
  const d = db();
  // 1) 精确名/区划码
  const exact = d.prepare("SELECT * FROM counties WHERE name=? OR code=? LIMIT 1").get(n, n) as any;
  if (exact) return exact;
  // 2) LIKE 模糊
  const like = d.prepare("SELECT * FROM counties WHERE name LIKE ? LIMIT 1").get("%" + n + "%") as any;
  if (like) return like;
  // 3) 简称智能匹配：查询的每个字都出现在县名中（如 喀左→喀喇沁左翼蒙古族自治县），取名字最短的命中
  const chars = [...new Set(n.replace(/(县|市|旗|区|自治|蒙古|族|蒙古族)/g, "").split(""))];
  if (chars.length >= 2) {
    const cands = (d.prepare("SELECT * FROM counties").all() as any[])
      .filter((c) => chars.every((ch) => c.name.includes(ch)))
      .sort((a, b) => a.name.length - b.name.length);
    if (cands.length) return cands[0];
  }
  return null;
}
/* END_RESOLVE */

