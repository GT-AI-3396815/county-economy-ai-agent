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
  throw new Error("nf");
}
const rich = JSON.parse(extractArray(s.indexOf("var counties = [")));
console.log("rich counties:", rich.length, "| keys:", rich[0] ? Object.keys(rich[0]).join(",") : "-");
fs.writeFileSync(__dirname + "/rich-counties.json", JSON.stringify(rich), "utf8");
