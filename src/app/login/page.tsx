import Link from "next/link";
import { LoginForm } from "@/components/client";
import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function LoginPage() {
  const u = await getSessionUser();
  if (u) redirect("/console");
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-500 p-6">
      <div className="w-full max-w-4xl grid md:grid-cols-2 bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="p-8 bg-gradient-to-br from-indigo-50 to-violet-50 hidden md:block">
          <div className="text-2xl font-bold">全国县域经济<span className="text-indigo-600">AI智能体</span>系统</div>
          <p className="text-sm text-slate-500 mt-3 leading-relaxed">5位AI员工 × 10大发售系统 × 36个行业智能体，服务 1836 个县域经济点位，让县域生意被看见、被信任、被成交。</p>
          <div className="mt-6 space-y-2 text-sm text-slate-600">
            <div>🗺️ 县域地图战略系统 · 产业/GDP/物产筛选</div>
            <div>🧾 工单交付中台 · 普通链路 + 政企 10 步专项</div>
            <div>✍️ OPC 创作者工作台 · 素材分库与考核</div>
            <div>🛡️ 合规安全 · 敏感词过滤 + AI 数字水印</div>
          </div>
          <div className="mt-8 text-xs text-slate-400">
            演示账号：admin/admin123 · finance/finance123<br />region/region123 · opc/opc123
          </div>
        </div>
        <div className="p-8 flex flex-col justify-center">
          <h1 className="text-lg font-bold mb-1">登录控制台</h1>
          <p className="text-sm text-slate-500 mb-6">总部运营 / 总部财务 / 区县运营 / OPC 创作者</p>
          <LoginForm />
          <Link href="/" className="text-xs text-slate-400 hover:text-indigo-600 mt-6 text-center">← 返回官网</Link>
        </div>
      </div>
    </div>
  );
}
