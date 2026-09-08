import Link from "next/link";
import { db } from "@/lib/db";
import { ensureSeed } from "@/lib/seed";
import { AGENTS, AGENT_STYLES } from "@/lib/types";
import { LAUNCH_SYSTEMS, TRACKS } from "@/lib/data/launch";
import { createLeadAction } from "@/lib/actions";
import { SubmitButton } from "@/components/client";
import { INDUSTRIES } from "@/lib/data/industries";

export const dynamic = "force-dynamic";

const MODULES = [
  { no: "01", name: "总部全国县域地图战略系统", desc: "1836 个县域经济点位，按产业 / GDP / 物产筛选，选择进入县城；县域档案含产业资源、城市配套、文旅地理、政企产业研判；订单看板与批量导入导出；分级权限直达对应县域。", icon: "🗺️" },
  { no: "02", name: "订单与交付管理引擎", desc: "商家 / 政企订单独立台账；年度套餐按月自动拆分（365 条视频 / 12 组海报 / 24 场活动…）；考核不合格返工重做，验收驱动生产；政府订单独立交付看板；对账凭证一键导出。", icon: "📦" },
  { no: "03", name: "36个行业五员工智能体集市", desc: "行业 × 县域 × 老板人设三大变量全部参数化；10大发售系统 + 行业知识库 + 县域痛点定制 + 行业模板 = 5 位协同虚拟员工；一键触发全流程方案；一县一品政企通道；行业模板库持续更新。", icon: "🏭" },
  { no: "04", name: "工单交付中台", desc: "普通链路：采集 → 诊断 → 生成 → 验收 → 交付；政企专项：10 步全流程；样片未验收禁止批量生产；光体 API 深度对接；月度物料自动拆分；政企成套打包交付。", icon: "🧾" },
  { no: "05", name: "OPC创作者工作台", desc: "OPC（县域内容合伙人）负责老板深度信息采集与素材拍摄：基础信息 / 性格特质 / 从业经历 / 价值观 / 个人标签 / 县域市场 / 门店现状七维采集；素材分库；AI 批量生成；验收提交；业绩看板与政企专项统计。", icon: "✍️" },
  { no: "06", name: "县域运营后台", desc: "辖区台账（商家 / 政企分开）；OPC 考核统计；拓客 / 续费 / 政企落地看板；县域资源库（产业档案 + 谈单方案）。", icon: "🏢" },
  { no: "07", name: "接口管理中心", desc: "光体 API：数字人视频、海报、门店物料批量生产通道；普通 / 政企高清算力双通道；调用日志、失败重试、成本统计；AI 数字水印全物料打标。", icon: "🔌" },
  { no: "08", name: "合规安全模块", desc: "素材权限隔离；操作留痕审计；敏感词过滤；AI 数字水印；导出管控；政企 / 招商文案合规专项校验。", icon: "🛡️" },
];

export default async function Landing({ searchParams }: { searchParams: Promise<any> }) {
  ensureSeed();
  await searchParams;
  const sp: any = await searchParams;
  const d = db();
  const counties = (d.prepare("SELECT COUNT(*) c FROM counties").get() as any).c;
  const provinces = (d.prepare("SELECT COUNT(DISTINCT province) c FROM counties").get() as any).c;

  return (
    <div className="bg-white">
      {/* Nav */}
      <header className="sticky top-0 z-40 backdrop-blur bg-white/85 border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-5 h-14 flex items-center justify-between">
          <div className="font-bold">全国县域经济<span className="text-indigo-600">AI智能体</span>系统</div>
          <nav className="hidden md:flex gap-6 text-sm text-slate-600">
            <a href="#pain" className="hover:text-indigo-600">商家痛点</a>
            <a href="#agents" className="hover:text-indigo-600">五大员工</a>
            <a href="#launch" className="hover:text-indigo-600">10大发售系统</a>
            <a href="#industries" className="hover:text-indigo-600">36个行业</a>
            <a href="#modules" className="hover:text-indigo-600">核心模块</a>
            <a href="#onecounty" className="hover:text-indigo-600">一县一品</a>
          </nav>
          <Link href="/login" className="btn-primary btn-sm">登录控制台</Link>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-gradient-to-b from-indigo-50 via-white to-white">
        <div className="max-w-6xl mx-auto px-5 py-16 md:py-24 text-center">
          <div className="inline-flex items-center gap-2 bg-indigo-100 text-indigo-700 rounded-full px-4 py-1.5 text-sm font-medium mb-6">
            🏆 县城 / 乡镇门店老板都在用的 AI 经营团队
          </div>
          <h1 className="text-3xl md:text-5xl font-bold leading-tight">
            你开店很拼，但<span className="text-indigo-600">内容、获客、成交</span><br className="hidden md:block" />这些事，交给 <span className="bg-indigo-600 text-white px-2 rounded-lg">5位AI员工</span>搞定
          </h1>
          <p className="text-slate-500 mt-5 max-w-2xl mx-auto leading-relaxed">
            全国县域经济 AI 智能体系统，给每个县城商家配齐一支「品牌顾问 + 营销策划 + 视觉设计 + 销售成交 + 客户服务」的虚拟员工团队：老板本人成为本地名人，生意被看见、被信任、被成交。
          </p>
          <div className="mt-8 flex flex-wrap gap-3 justify-center">
            <a href="#consult" className="btn-primary px-6 py-3">立即咨询</a>
            <Link href="/login" className="btn-ghost px-6 py-3">进入系统演示</Link>
          </div>
          <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto">
            {[["1836", "县域经济点位"], [`${counties}+`, `已建档（覆盖 ${provinces} 省）`], ["36", "行业智能体"], ["10", "大发售系统"]].map(([v, k]) => (
              <div key={k} className="card p-4">
                <div className="text-2xl font-bold text-indigo-600">{v}</div>
                <div className="text-xs text-slate-500 mt-1">{k}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 痛点 */}
      <section id="pain" className="max-w-6xl mx-auto px-5 py-16">
        <h2 className="text-2xl md:text-3xl font-bold text-center">县域老板的四大死结</h2>
        <p className="text-center text-slate-500 mt-2">不是产品不行，是没人帮你说给全城听</p>
        <div className="grid md:grid-cols-4 gap-4 mt-10">
          {[
            ["🙈", "被看见难", "酒香也怕巷子深：不会拍、不敢拍、拍了没人看，同城流量永远刷不到你"],
            ["🤝", "被信任难", "县城熟人社会：发传单不如熟人说一句，但口碑攒得慢、传不远"],
            ["💸", "成交难", "客人进店比价三百家：没有必买序列，全靠临场发挥，客单上不去"],
            ["🔁", "复购难", "成交即失联：没有交付钩子、没有转介绍机制，老客带不来新客"],
          ].map(([icon, t, desc]) => (
            <div key={t} className="card p-5 text-center hover:shadow-md transition-shadow">
              <div className="text-3xl">{icon}</div>
              <h3 className="font-semibold mt-3">{t}</h3>
              <p className="text-sm text-slate-500 mt-2 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 五大员工 */}
      <section id="agents" className="bg-slate-50">
        <div className="max-w-6xl mx-auto px-5 py-16">
          <h2 className="text-2xl md:text-3xl font-bold text-center">5位AI员工 · 一个整编团队</h2>
          <p className="text-center text-slate-500 mt-2">5 位员工 × 36个行业 = 180 个垂直 AI 岗位，按行业定制上岗</p>
          <div className="grid md:grid-cols-5 gap-4 mt-10">
            {Object.entries(AGENTS).map(([k, a]) => (
              <div key={k} className="card p-5 hover:-translate-y-1 transition-transform">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center text-lg font-bold ${AGENT_STYLES[k as keyof typeof AGENT_STYLES].chip}`}>{a.name.slice(0, 1)}</div>
                <h3 className="font-semibold mt-3">{a.name}</h3>
                <div className="text-xs text-slate-400">{a.title}</div>
                <p className="text-sm text-slate-500 mt-2 leading-relaxed">{a.desc}</p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {a.systems.split("、").map((s) => <span key={s} className={`badge ${AGENT_STYLES[k as keyof typeof AGENT_STYLES].badge}`}>{s}</span>)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10大发售系统 */}
      <section id="launch" className="max-w-6xl mx-auto px-5 py-16">
        <h2 className="text-2xl md:text-3xl font-bold text-center">10大发售系统</h2>
        <p className="text-center text-slate-500 mt-2">行业 × 县域 × 老板人设，全部参数化推演，直接落地</p>
        <div className="grid md:grid-cols-2 gap-4 mt-10">
          {LAUNCH_SYSTEMS.map((l, i) => (
            <div key={l.code} className="card p-5 flex gap-4">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white flex items-center justify-center font-bold text-sm shrink-0">{String(i + 1).padStart(2, "0")}</div>
              <div>
                <h3 className="font-semibold">{l.name}</h3>
                <p className="text-sm text-slate-500 mt-1">{l.summary}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 36个行业 */}
      <section id="industries" className="bg-slate-900 text-white">
        <div className="max-w-6xl mx-auto px-5 py-16">
          <h2 className="text-2xl md:text-3xl font-bold text-center">36个行业智能体集市</h2>
          <p className="text-center text-slate-400 mt-2">每个行业一套痛点定制知识库，五大员工按行业上岗</p>
          <div className="flex flex-wrap gap-2 mt-10 justify-center">
            {INDUSTRIES.map((i) => (
              <span key={i.code} className="bg-white/10 hover:bg-white/20 transition-colors rounded-full px-4 py-2 text-sm">{i.name}</span>
            ))}
          </div>
          <p className="text-center text-slate-400 text-sm mt-8">行业 × 县域 × 老板人设 → 一键生成全流程方案（诊断/全案/内容/话术/交付）</p>
        </div>
      </section>

      {/* 核心模块 */}
      <section id="modules" className="max-w-6xl mx-auto px-5 py-16">
        <h2 className="text-2xl md:text-3xl font-bold text-center">八大核心功能模块</h2>
        <p className="text-center text-slate-500 mt-2">从总部战略到一线交付的完整闭环</p>
        <div className="grid md:grid-cols-2 gap-4 mt-10">
          {MODULES.map((m) => (
            <div key={m.no} className="card p-5 flex gap-4 hover:shadow-md transition-shadow">
              <div className="text-3xl">{m.icon}</div>
              <div>
                <div className="text-xs text-indigo-500 font-bold">模块 {m.no}</div>
                <h3 className="font-semibold">{m.name}</h3>
                <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">{m.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 一县一品 */}
      <section id="onecounty" className="bg-gradient-to-b from-violet-50 to-white">
        <div className="max-w-6xl mx-auto px-5 py-16">
          <h2 className="text-2xl md:text-3xl font-bold text-center">一县一品 · 政企定制包</h2>
          <p className="text-center text-slate-500 mt-2">4 大赛道 · 政企专属五员工定制 · 10 步交付 · 高清算力通道</p>
          <div className="grid md:grid-cols-4 gap-4 mt-10">
            {TRACKS.map((t) => (
              <div key={t.code} className="card p-5">
                <h3 className="font-semibold">{t.name}</h3>
                <p className="text-sm text-slate-500 mt-2">{t.desc}</p>
                <div className="mt-3 text-xs text-slate-400">示例产出：{t.sample_products.join(" / ")}</div>
              </div>
            ))}
          </div>
          <div className="card p-6 mt-6 max-w-3xl mx-auto">
            <h3 className="font-semibold text-center">政企专项 10 步交付流程</h3>
            <div className="flex flex-wrap gap-1.5 justify-center mt-4 text-xs">
              {["产业资料采集", "产业深度诊断", "公共品牌定位", "人设与品牌故事", "全年活动日历", "样片生成", "分阶段验收", "批量物料生产", "成套打包交付", "归档与续约激励"].map((s, i) => (
                <span key={s} className="bg-violet-100 text-violet-700 rounded-full px-3 py-1.5">{i + 1}. {s}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 合作咨询 */}
      <section id="consult" className="max-w-3xl mx-auto px-5 py-16">
        <h2 className="text-2xl md:text-3xl font-bold text-center">合作咨询</h2>
        <p className="text-center text-slate-500 mt-2">区县代理 / OPC 创作者 / 商家客户 / 政府单位，四类合作统一入口</p>
        {sp.ok ? (
          <div className="card p-8 mt-8 text-center">
            <div className="text-4xl">✅</div>
            <h3 className="font-semibold text-lg mt-3">已收到您的咨询</h3>
            <p className="text-sm text-slate-500 mt-2">总部将在 1 个工作日内联系您。您也可以直接登录控制台体验完整系统。</p>
            <Link href="/login" className="btn-primary mt-5">进入控制台</Link>
          </div>
        ) : (
          <form action={createLeadAction} className="card p-6 mt-8 grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">合作类型</label>
              <select name="type" className="input">
                <option value="region">区县代理（区县运营团队）</option>
                <option value="opc">OPC 创作者</option>
                <option value="merchant">商家客户</option>
                <option value="gov">政府单位（一县一品）</option>
              </select>
            </div>
            <div><label className="label">姓名</label><input name="name" className="input" required /></div>
            <div><label className="label">电话</label><input name="phone" className="input" required /></div>
            <div><label className="label">所在县域</label><input name="county" className="input" placeholder="如：山东 曹县" /></div>
            <div><label className="label">行业</label><input name="industry" className="input" placeholder="如：火锅 / 文旅 / 农业" /></div>
            <div className="col-span-2"><label className="label">需求描述</label><textarea name="note" rows={3} className="input" placeholder="想了解代理政策 / 想给店里配 5位AI员工 / 想做一县一品…" /></div>
            <div className="col-span-2 text-center"><SubmitButton className="btn-primary px-8 py-3" pendingText="提交中…">提交咨询</SubmitButton></div>
          </form>
        )}
      </section>

      <footer className="border-t border-slate-100 py-8 text-center text-xs text-slate-400">
        全国县域经济 AI 智能体系统 · 总部中台 → 区县运营 → OPC 创作者 → 商家/政企 · 五级协同生态<br />
        让县域生意被看见、被信任、被成交
      </footer>
    </div>
  );
}
