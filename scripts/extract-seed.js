const fs = require("fs");
const s = fs.readFileSync("C:/Users/AW/Desktop/县域经济战略发展系统.html", "utf8");
function extractBracket(fromIdx, openCh, closeCh) {
  const start = s.indexOf(openCh, fromIdx);
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (esc) { esc = false; continue; }
    if (ch === "\\") { esc = true; continue; }
    if (ch === '"' || ch === "'") {
      if (!inStr) { inStr = ch; continue; }
      if (inStr === ch) { inStr = false; continue; }
      continue;
    }
    if (inStr) continue;
    if (ch === openCh) depth++;
    if (ch === closeCh) { depth--; if (depth === 0) return s.slice(start, i + 1); }
  }
  throw new Error("nf from " + fromIdx);
}
const sdText = extractBracket(s.indexOf("const SEED_DATA ="), "[", "]");
// JS 对象字面量 → JSON：键无引号 + 单引号字符串。用 eval 解析
const sd = eval("(" + sdText + ")");
console.log("SEED_DATA counties:", sd.length);
console.log("names:", sd.map((x) => x.name).join(","));
fs.writeFileSync(__dirname + "/seed-data.json", JSON.stringify(sd), "utf8");
