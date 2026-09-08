import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, StatCard } from "@/components/ui";
import { ComplianceChecker } from "@/components/client";

export const dynamic = "force-dynamic";

// 商家常见违规词速查（按类别）
const RISK_WORDS: { cat: string; level: string; words: string[]; fix: string }[] = [
  { cat: "绝对化用语", level: "高危", words: ["最好", "第一", "顶级", "独家", "史上最", "全网最低"], fix: "改为「区域口碑」「本地老店」等可举证表述" },
  { cat: "权威背书", level: "高危", words: ["国家级", "政府认证", "官方指定", "免检"], fix: "只引用有书面文件的资质，标注证书编号" },
  { cat: "医疗功效", level: "高危", words: ["包治", "根治", "无副作用", "药食同源治病"], fix: "食品不得宣称疗效；改为成分与工艺介绍" },
  { cat: "收益承诺", level: "高危", words: ["稳赚", "包赔", "躺赚", "零风险"], fix: "改为经营模式说明，不承诺回报" },
  { cat: "诱导互动", level: "中危", words: ["点击领奖", "转发抽奖", "加微信返现"], fix: "活动规则需明示，奖品价值如实" },
  { cat: "数据夸大", level: "中危", words: ["100%好评", "销量第一", "10万+回购"], fix: "数据须可溯源，标注统计口径与时间" },
];

export default async function ComplianceBizPage() {
  await requireRole(["admin", "region", "opc"]);
  const d = db();
  const words = d.prepare("SELECT word, level FROM sensitive_words ORDER BY level DESC, id").all() as any[];
  const blockWords = words.filter((w) => w.level === "block");

  return (
    <div>
      <PageHeader title="🛡️ 商家合规自查" desc="发圈/直播/海报前的自查工具：文案体检 + 违禁词速查 + 红线清单。所有 AI 生成物料已自动过滤并打水印，这里管的是你自己手写的那部分。" />

      <div className="grid grid-cols-3 gap-4 mb-5">
        <StatCard label="文案体检" value="免费" sub="粘贴即查，秒级出结果" />
        <StatCard label="违禁词库" value={words.length + " 条"} sub={"高危 " + blockWords.length + " 条已自动过滤"} accent="amber" />
        <StatCard label="数字水印" value="自动打标" sub="全部 AI 物料可追溯" accent="violet" />
      </div>

      <Panel title="文案体检（发圈前必查）" desc="粘贴你手写的朋友圈/直播口播/海报文案，规则引擎逐条体检">
        <ComplianceChecker />
      </Panel>

      <div className="grid lg:grid-cols-2 gap-5">
        <Panel title="高危违禁词速查" desc="命中即整改，别等处罚通知书">
          <div className="space-y-2">
            {RISK_WORDS.map((r) => (
              <div key={r.cat} className="border border-slate-100 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <Badge color={r.level === "高危" ? "red" : "amber"}>{r.level}</Badge>
                  <b className="text-sm">{r.cat}</b>
                </div>
                <div className="text-xs text-slate-500 mb-1">高风险词：{r.words.join(" / ")}</div>
                <div className="text-xs text-emerald-700">✓ 正确姿势：{r.fix}</div>
              </div>
            ))}
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel title="三条不可触碰的红线">
            <div className="space-y-3 text-sm">
              <div><b className="text-rose-600">红线一 · 不夸大</b><p className="text-xs text-slate-500 mt-1">不说"最好/第一/独家"，改用可举证的事实："开了 15 年""回头客 3000+"。</p></div>
              <div><b className="text-rose-600">红线二 · 不越界</b><p className="text-xs text-slate-500 mt-1">食品不谈疗效、招商不承诺收益、服务不贬低同行。</p></div>
              <div><b className="text-rose-600">红线三 · 不失联</b><p className="text-xs text-slate-500 mt-1">承诺的服务必须兑现；活动规则、售后口径提前公示。</p></div>
            </div>
          </Panel>
          <Panel title="为什么 important（处罚成本参考）">
            <ul className="text-sm space-y-2 list-disc pl-5 text-slate-600">
              <li>广告法绝对化用语：起罚 20 万元</li>
              <li>虚假宣传疗效：起罚 10 万元，情节严重吊销执照</li>
              <li>普通违规用词被职业打假：单次索赔 500—5000 元起</li>
            </ul>
            <p className="text-xs text-slate-400 mt-2">成本对比：一条合规文案 0 元，一次处罚起步 20 万元——自查 30 秒，值。</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
