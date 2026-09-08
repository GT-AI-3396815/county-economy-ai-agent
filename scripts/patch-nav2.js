const fs = require("fs");
let a = fs.readFileSync("src/lib/auth.ts", "utf8");
const start = a.indexOf("  // —— 政务版：战略 / 督办 / 政企 ——");
const end = a.indexOf("];", start);
if (start < 0 || end < 0) { console.log("NAV MISS"); process.exit(1); }
const L = [
  '  // —— 政务版（总部/县域运营）——',
  '  { href: "/console/leader", label: "领导驾驶舱", icon: "🎯", roles: ["admin", "region", "finance"], ver: "gov" },',
  '  { href: "/console/supervision", label: "工程督办看板", icon: "🚦", roles: ["admin", "region"], ver: "gov" },',
  '  { href: "/console/map", label: "县域地图战略系统", icon: "🗺️", roles: ["admin", "finance", "region"], ver: "gov" },',
  '  { href: "/console/data-sync", label: "数据同步中心", icon: "🔄", roles: ["admin", "finance", "region"], ver: "gov" },',
  '  { href: "/console/onecounty", label: "一县一品·政企", icon: "🏛️", roles: ["admin", "region", "finance"], ver: "gov" },',
  '  { href: "/console/compliance", label: "合规安全模块", icon: "🛡️", roles: ["admin", "finance"], ver: "gov" },',
  '  { href: "/console/users", label: "账号与权限", icon: "👥", roles: ["admin"], ver: "gov" },',
  '  // —— 商家版（五项核心）——',
  '  { href: "/console/studio", label: "商家工作台（六步流程）", icon: "🧭", roles: ["admin", "region", "opc", "finance"], ver: "biz" },',
  '  { href: "/console/my-merchants", label: "我的商家", icon: "🏪", roles: ["admin", "region", "opc"], ver: "biz" },',
  '  { href: "/console/workorders", label: "交付中心", icon: "📦", roles: ["admin", "region"], ver: "biz" },',
  '  { href: "/console/cases", label: "资源中心", icon: "📚", roles: ["admin", "region", "opc"], ver: "biz" },',
  '  { href: "/console/notifications", label: "提醒中心", icon: "🔔", roles: ["admin", "finance", "region", "opc"], ver: "biz" },',
  '  // —— 总部专用（低频，政务版可见）——',
  '  { href: "/console/finance", label: "总部财务台账", icon: "💰", roles: ["admin", "finance"], ver: "gov" },',
  '  { href: "/console/orders", label: "订单台账", icon: "🧾", roles: ["admin", "finance", "region"], ver: "gov" },',
  '  { href: "/console/agentops", label: "AI员工运营", icon: "🤖", roles: ["admin", "region"], ver: "gov" },',
  '  { href: "/console/api-center", label: "接口管理中心", icon: "🔌", roles: ["admin"], ver: "gov" },',
  '  { href: "/console/industries", label: "36个行业智能体集市", icon: "🏭", roles: ["admin", "region"], ver: "gov" },',
  '  { href: "/console/launch", label: "10大发售系统", icon: "🚀", roles: ["admin", "region"], ver: "gov" },',
  '  { href: "/console/leads", label: "合作咨询线索", icon: "📥", roles: ["admin", "region"], ver: "gov" },',
  '  { href: "/console", label: "运营总览", icon: "📊", roles: ["admin", "finance", "region", "opc"], ver: "both" },'
].join("\n");
a = a.slice(0, start) + L + "\n" + a.slice(end);
// biz 顺序
const bo = 'biz: ["/console/studio", "/console/my-merchants", "/console/workorders", "/console/cases", "/console/notifications", "/console"],';
if (a.includes('biz: ["/console"')) {
  a = a.replace(/biz: \[[^\]]*\],/, bo);
}
if (!a.includes(bo)) a = a.replace("const VERSION_ORDER: Record<SysVersion, string[]> = {", 'const VERSION_ORDER: Record<SysVersion, string[]> = {\n  ' + bo);
fs.writeFileSync("src/lib/auth.ts", a);
console.log("NAV v2 applied");
