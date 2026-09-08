// 从附件 HTML 提取中国地图 SVG 数据 / 区域数据 / 富县域档案
const fs = require("fs");
const s = fs.readFileSync("C:/Users/AW/Desktop/县域经济战略发展系统.html", "utf8");

function extractArray(fromIdx) {
  const start = s.indexOf("[", fromIdx);
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (esc) { esc = false; continue; }
    if (ch === "\\") { esc = true; continue; }
    if (ch === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (ch === "[") depth++;
    if (ch === "]") { depth--; if (depth === 0) return s.slice(start, i + 1); }
  }
  throw new Error("array not found from " + fromIdx);
}

const provArr = JSON.parse(extractArray(s.indexOf("provinces: [")));
const ctArr = JSON.parse(extractArray(s.indexOf("counties: [")));
console.log("provinces:", provArr.length, "| counties:", ctArr.length);
const out = { width: 1000, height: 625.0, provinces: provArr, counties: ctArr };
fs.writeFileSync(__dirname + "/../src/lib/data/china-map.json", JSON.stringify(out), "utf8");
console.log("china-map.json:", (fs.statSync(__dirname + "/../src/lib/data/china-map.json").size / 1024).toFixed(1) + "KB");

// REGION_DATA（区域引擎）
function extractObj(fromIdx) {
  const start = s.indexOf("{", fromIdx);
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (esc) { esc = false; continue; }
    if (ch === "\\") { esc = true; continue; }
    if (ch === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (ch === "{") depth++;
    if (ch === "}") { depth--; if (depth === 0) return s.slice(start, i + 1); }
  }
  throw new Error("obj not found");
}
const rdText = extractObj(s.indexOf("var REGION_DATA ="));
fs.writeFileSync(__dirname + "/region-data.json", rdText, "utf8");
const rd = JSON.parse(rdText);
console.log("REGION_DATA regions:", Object.keys(rd));

// 富县域档案（curated counties 数组）
let rich = [];
try {
  rich = JSON.parse(extractArray(s.indexOf("var counties = [")));
  console.log("rich counties:", rich.length, "sample keys:", rich[0] ? Object.keys(rich[0]) : "-");
  fs.writeFileSync(__dirname + "/rich-counties.json", JSON.stringify(rich), "utf8");
} catch (e) {
  console.log("rich counties extract failed:", e.message);
}
