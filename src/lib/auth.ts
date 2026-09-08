import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { ensureSeed } from "./seed";
import type { Role, SessionUser } from "./types";
import crypto from "node:crypto";

export function hashPassword(s: string) {
  return Buffer.from(s + ":county-salt").toString("base64url");
}

export async function getSessionUser(): Promise<SessionUser | null> {
  ensureSeed();
  const store = await cookies();
  const token = store.get("sid")?.value;
  if (!token) return null;
  const d = db();
  const row = d.prepare("SELECT s.expires_at, u.id, u.username, u.name, u.role, u.region_code FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?").get(token) as any;
  if (!row || row.expires_at < Date.now()) return null;
  return { id: row.id, username: row.username, name: row.name, role: row.role as Role, region_code: row.region_code };
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) redirect("/login");
  return u;
}

export async function requireRole(roles: Role[]): Promise<SessionUser> {
  const u = await requireUser();
  if (!roles.includes(u.role)) redirect("/console");
  return u;
}

export async function login(username: string, password: string): Promise<string | null> {
  ensureSeed();
  const d = db();
  const u = d.prepare("SELECT * FROM users WHERE username = ? AND password = ? AND status='active'").get(username.trim(), hashPassword(password)) as any;
  if (!u) return "用户名或密码错误";
  const token = crypto.randomBytes(24).toString("hex");
  d.prepare("INSERT INTO sessions(token,user_id,expires_at) VALUES (?,?,?)").run(token, u.id, Date.now() + 7 * 86400_000);
  d.prepare("INSERT INTO audit_logs(username,role,action,target,detail) VALUES (?,?,?,?,?)").run(u.username, u.role, "登录", "auth", `IP: 内网`);
  const store = await cookies();
  store.set("sid", token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 7 * 86400 });
  return null;
}

export async function logout() {
  const store = await cookies();
  const token = store.get("sid")?.value;
  if (token) db().prepare("DELETE FROM sessions WHERE token = ?").run(token);
  store.delete("sid");
}

// 各角色可访问的模块
export type SysVersion = "gov" | "biz" | "admin";
export const NAV: { href: string; label: string; icon: string; roles: Role[]; ver: SysVersion | "both" }[] = [
  { href: "/console", label: "县域信息", icon: "📊", roles: ["admin", "finance", "region", "opc"], ver: "gov" },
  { href: "/console", label: "行业信息", icon: "📊", roles: ["admin", "finance", "region", "opc"], ver: "biz" },
  // —— 政务版（总部/县域运营）——
  { href: "/console/leader", label: "领导驾驶舱", icon: "🎯", roles: ["admin", "region", "finance"], ver: "gov" },
  { href: "/console/supervision", label: "工程督办看板", icon: "🚦", roles: ["admin", "region"], ver: "gov" },
  { href: "/console/map", label: "县域地图战略系统", icon: "🗺️", roles: ["admin", "finance", "region"], ver: "gov" },
  { href: "/console/data-sync", label: "数据同步中心", icon: "🔄", roles: ["admin", "finance", "region"], ver: "gov" },
  { href: "/console/onecounty", label: "一县一品·政企", icon: "🏛️", roles: ["admin", "region", "finance"], ver: "gov" },
  { href: "/console/compliance", label: "合规安全模块", icon: "🛡️", roles: ["admin", "finance"], ver: "gov" },
  { href: "/console/users", label: "账号与权限", icon: "👥", roles: ["admin"], ver: "admin" },
  // —— 商家版（五项核心）——
  { href: "/console/studio", label: "商家工作台", icon: "🧭", roles: ["admin", "region", "opc", "finance"], ver: "biz" },
  { href: "/console/my-merchants", label: "我的商家", icon: "🏪", roles: ["admin", "region", "opc"], ver: "biz" },
  { href: "/console/workorders", label: "交付中心", icon: "📦", roles: ["admin", "region"], ver: "biz" },
  { href: "/console/cases", label: "资源中心", icon: "📚", roles: ["admin", "region", "opc"], ver: "biz" },
  { href: "/console/notifications", label: "提醒中心", icon: "🔔", roles: ["admin", "finance", "region", "opc"], ver: "biz" },
  { href: "/console/compliance-biz", label: "商家合规自查", icon: "✅", roles: ["admin", "region", "opc"], ver: "biz" },
  { href: "/console/api-center", label: "接口管理中心", icon: "🔌", roles: ["admin"], ver: "admin" },
  // —— 总部专用（低频，政务版可见）——
  { href: "/console/finance", label: "总部财务台账", icon: "💰", roles: ["admin", "finance"], ver: "admin" },
  { href: "/console/orders", label: "订单台账", icon: "🧾", roles: ["admin", "finance", "region"], ver: "admin" },
  { href: "/console/leads", label: "合作咨询线索", icon: "📥", roles: ["admin", "region"], ver: "admin" },
];

// 各版本的导航排序
export const VERSION_ORDER: Record<SysVersion, string[]> = {
  admin: ["/console/users", "/console/api-center", "/console/finance", "/console/orders", "/console/leads"],
  gov: ["/console", "/console/leader", "/console/supervision", "/console/map", "/console/data-sync", "/console/onecounty", "/console/notifications", "/console/compliance", "/console/users"],
  biz: ["/console", "/console/studio", "/console/my-merchants", "/console/workorders", "/console/cases", "/console/notifications"],
};

const ADMIN_META_EXTRA = true;
export const VERSION_META: Record<SysVersion, { name: string; brand: string; desc: string; home: string }> = {
  gov: { name: "政务版", brand: "全国县域经济AI智能体系统 · 政务版", desc: "面向县域政府 · 战略研判 / 工程督办 / 政企合作", home: "/console/leader" },
  biz: { name: "商家版", brand: "全国县域经济AI智能体系统 · 商家版", desc: "面向县域商家 · 精准获客 / 交付管理 / 降本增效", home: "/console" },
  admin: { name: "后台管理", brand: "全国县域经济AI智能体系统 · 后台管理", desc: "账号权限 · 接口配置 · 系统设置", home: "/console/users" },
};

export function defaultVersion(role: Role): SysVersion {
  return role === "opc" || role === "finance" ? "biz" : "gov";
}

export function getNavFor(version: SysVersion, role: Role) {
  const order = VERSION_ORDER[version];
  return NAV.filter((n) => n.roles.includes(role) && (n.ver === "both" || n.ver === version))
    .sort((a, b) => { const ia = order.indexOf(a.href); const ib = order.indexOf(b.href); return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib); });
}
