// 全局文案统一：5位AI员工 / 10大发售系统 / 36个行业 / 县域运营后台
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    const st = fs.statSync(p);
    if (st.isDirectory()) { if (!/node_modules|\.next|data|scripts/.test(f)) walk(p); }
    else if (/\.(tsx?|md|mjs)$/.test(f)) files.push(p);
  }
})(ROOT + "/src");
files.push(ROOT + "/README.md");

const RULES = [
  // 长短语优先
  ["5 位 AI 虚拟员工", "5位AI员工"],
  ["5位AI虚拟员工", "5位AI员工"],
  ["5 大 AI 虚拟员工", "5位AI员工"],
  ["5 位 AI 员工", "5位AI员工"],
  ["5 位虚拟员工", "5位AI员工"],
  ["5位虚拟员工", "5位AI员工"],
  ["5 大虚拟员工", "5位AI员工"],
  ["5大虚拟员工", "5位AI员工"],
  ["5 AI 员工 · 10 发售系统 · 36 行业", "5位AI员工 · 10大发售系统 · 36个行业"],
  ["5位AI员工 · 10大发售系统 · 36 行业", "5位AI员工 · 10大发售系统 · 36个行业"],
  ["10 大发售系统", "10大发售系统"],
  ["36 行业智能体", "36个行业智能体"],
  ["36行业智能体", "36个行业智能体"],
  ["36 行业集市", "36个行业集市"],
  ["36行业集市", "36个行业集市"],
  ["36 行业模板库", "36个行业模板库"],
  ["36 行业", "36个行业"],
  ["36行业", "36个行业"],
  ["区县运营后台", "县域运营后台"],
];

let totalChanges = 0;
for (const f of files) {
  let s = fs.readFileSync(f, "utf8");
  const before = s;
  for (const [a, b] of RULES) s = s.split(a).join(b);
  if (s !== before) {
    fs.writeFileSync(f, s, "utf8");
    const n = RULES.reduce((acc, [a]) => acc + before.split(a).length - 1, 0);
    totalChanges += n;
    console.log("patched", path.relative(ROOT, f), `(${n} 处)`);
  }
}
console.log("TOTAL:", totalChanges);
