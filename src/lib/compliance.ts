// 审计日志 / 敏感词过滤 / 水印
import { db } from "./db";
import type { SessionUser } from "./types";

export function audit(user: SessionUser | null, action: string, target: string, detail: string) {
  db().prepare("INSERT INTO audit_logs(username,role,action,target,detail) VALUES (?,?,?,?,?)")
    .run(user?.username || "system", user?.role || "-", action, target, detail.slice(0, 500));
}

export function getSensitiveWords() {
  return db().prepare("SELECT * FROM sensitive_words").all() as any[];
}

// 内容合规过滤：block 级替换，review 级标注
export function filterSensitive(text: string): { text: string; blocked: string[]; review: string[] } {
  const words = getSensitiveWords();
  let out = text;
  const blocked: string[] = [];
  const review: string[] = [];
  for (const w of words) {
    if (!w.word) continue;
    if (out.includes(w.word)) {
      if (w.level === "block") {
        blocked.push(w.word);
        out = out.split(w.word).join(w.replacement || "▓▓");
      } else {
        review.push(w.word);
      }
    }
  }
  return { text: out, blocked, review };
}

// 政企/招商文案专项合规校验（规则引擎）
export function govComplianceCheck(text: string): { rule: string; level: string; hits: string[] }[] {
  const rules: { rule: string; re: RegExp; level: string }[] = [
    { rule: "《广告法》绝对化用语", re: /(最好|最佳|最优|第一品牌|顶级|极致|独一无二|史上最)/g, level: "high" },
    { rule: "未经核实的权威背书", re: /(国家级|政府认证|领导推荐|官方指定|免检)/g, level: "high" },
    { rule: "医疗功效违规宣称", re: /(包治|根治|药到病除|无副作用|延年益寿|抗癌|降三高)/g, level: "high" },
    { rule: "收益承诺类话术", re: /(稳赚|包赔|零风险|保底收益|翻倍)/g, level: "high" },
    { rule: "诱导性表述", re: /(点击领奖|转发抽奖|加微信返现|限时秒杀最后)/g, level: "mid" },
    { rule: "夸张数字表述", re: /(100%|[0-9]+%以上用户)/g, level: "mid" },
  ];
  const res: { rule: string; level: string; hits: string[] }[] = [];
  for (const r of rules) {
    const hits = [...text.matchAll(r.re)].map((m) => m[0]);
    if (hits.length) res.push({ rule: r.rule, level: r.level, hits: [...new Set(hits)] });
  }
  return res;
}

export function applyWatermark(text: string, watermark: string) {
  return `${text}\n\n—\n🛡 AI数字水印：${watermark} | 生成时间：${new Date().toLocaleString("zh-CN")}`;
}

export function getApiConfig() {
  const row = db().prepare("SELECT * FROM api_config WHERE id = 1").get() as any;
  return row || { enabled: 0, base_url: "", api_key: "", model: "glm-4-flash", channel_normal: "standard", channel_gov: "hd", watermark: "AI生成", export_control: 0 };
}

export function logApi(log: Partial<{ kind: string; model: string; endpoint: string; status: string; latency_ms: number; est_cost: number; chars: number; workorder_id: number | null; error: string }>) {
  db().prepare("INSERT INTO api_logs(kind,model,endpoint,status,latency_ms,est_cost,chars,workorder_id,error) VALUES (?,?,?,?,?,?,?,?,?)")
    .run(log.kind || "mock", log.model || "-", log.endpoint || "-", log.status || "ok", log.latency_ms || 0, log.est_cost || 0, log.chars || 0, log.workorder_id ?? null, log.error || "");
}
