import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader, Panel, Badge, Crumbs, StatCard } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { saveCollectionAction, makeSampleAction, reviewSampleAction, runStepAction, acceptWorkorderAction, deliverWorkorderAction, claimWorkorderAction, saveMaterialAction, govStepAction, saveMetricAction } from "@/lib/actions";
import { WO_STATUS, NORMAL_STEPS, MATERIAL_TYPES, AGENTS } from "@/lib/types";
import { GOV_STEPS } from "@/lib/data/launch";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function WorkorderDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const d = db();
  const w = d.prepare(`SELECT w.*, c.name AS county, c.province, u.name AS opc_name FROM workorders w
    LEFT JOIN counties c ON c.id=w.county_id LEFT JOIN users u ON u.id=w.opc_id WHERE w.id=?`).get(Number(id)) as any;
  if (!w) return <div>工单不存在</div>;
  const payload = JSON.parse(w.payload || "{}");
  const sample = JSON.parse(w.sample || "null");
  const materials: any[] = JSON.parse(w.materials || "[]");
  const timeline: any[] = JSON.parse(w.timeline || "[]");
  const collection = payload.collection || {};
  const isGov = w.kind === "gov";
  const stepIdx = isGov ? w.gov_step : w.step_index;
  const canReview = ["admin", "region"].includes(user.role);
  const canWork = ["admin", "region", "opc"].includes(user.role);
  const sampleApproved = !!sample?.approved;
  const ind = w.industry_code ? (d.prepare("SELECT name FROM industries WHERE code=?").get(w.industry_code) as any)?.name : "—";
  const metrics = d.prepare("SELECT * FROM wo_metrics WHERE wo_id=? ORDER BY month").all(w.id) as any[];

  return (
    <div>
      <Crumbs items={[{ href: "/console/workorders", label: "工单中台" }, { label: w.no }]} />
      <PageHeader title={`${w.no} · ${w.title}`} desc={`${isGov ? "政企专项 · 10 步全流程（高清算力通道）" : "商家交付 · 普通链路（采集→诊断→生成→验收→交付）"} · 县域：${w.province}·${w.county} · 行业：${ind}`}>
        {isGov && <a className="btn-ghost" href={`/api/export/govpack?woId=${w.id}`}>下载政企物料包</a>}
      </PageHeader>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="当前状态" value={WO_STATUS[w.status] || w.status} sub={isGov ? `第 ${Math.max(stepIdx, 1)} / 10 步` : `第 ${Math.max(stepIdx, 0) + 1} / 5 步`} />
        <StatCard label="OPC 负责人" value={w.opc_name || "待认领"} accent="emerald" sub={w.opc_id === user.id ? "（我负责的工单）" : ""} />
        <StatCard label="已产物料" value={materials.length} sub={`含政企高清：${isGov ? "是" : "否"}`} accent="violet" />
        <StatCard label="样片验收" value={sample ? (sampleApproved ? "已通过" : w.status === "sample_rejected" ? "已驳回" : "待验收") : "未提交"} accent={sampleApproved ? "emerald" : "amber"} />
      </div>

      {/* 步骤条 */}
      <div className="card p-5 mb-5">
        <div className="flex gap-1">
          {(isGov ? GOV_STEPS.map((s) => s.name) : [...NORMAL_STEPS]).map((s, i) => (
            <div key={s} className="flex-1">
              <div className={`h-2 rounded-full ${i < stepIdx ? "bg-indigo-500" : i === stepIdx ? "bg-amber-400" : "bg-slate-200"}`} />
              <div className="text-[11px] text-slate-500 mt-1.5 truncate">{i + 1}. {s}</div>
            </div>
          ))}
        </div>
      </div>

      {!isGov ? (
        <>
          {/* 第 1 步 采集 */}
          <Panel title="STEP 1 · 采集（老板深度信息）" desc="OPC 线下采集：人品合一与直觉人设的原材料。">
            {!w.opc_id && canWork ? (
              <form action={claimWorkorderAction}><input type="hidden" name="id" value={w.id} /><SubmitButton>认领此工单</SubmitButton></form>
            ) : (
              <form action={saveCollectionAction} className="grid grid-cols-2 gap-3">
                <input type="hidden" name="id" value={w.id} />
                <div className="col-span-2"><label className="label">性格特质与直觉天赋（口才/手艺/审美/共情）</label><input name="traits" defaultValue={collection.traits} className="input" placeholder="如：手艺人型，话不多但爱钻研" /></div>
                <div className="col-span-2"><label className="label">老板人设一句话</label><input name="persona" defaultValue={collection.persona} className="input" placeholder="如：实在、话少、手艺好" /></div>
                <div className="col-span-2"><label className="label">从业故事（人品合一素材）</label><textarea name="story" defaultValue={collection.story} rows={2} className="input" placeholder="从业 15 年，坚持每天现做…" /></div>
                <div><label className="label">价值观底线</label><input name="values" defaultValue={collection.values} className="input" placeholder="不卖隔夜货" /></div>
                <div><label className="label">个人标签（逗号分隔）</label><input name="tags" defaultValue={collection.tags} className="input" placeholder="实在人,手艺人,社区名人" /></div>
                <div><label className="label">主要市场</label><input name="market" defaultValue={collection.market} className="input" placeholder="周边 3 公里社区" /></div>
                <div><label className="label">门店现状</label><input name="store" defaultValue={collection.store} className="input" placeholder="营业 10 年，熟客占比 60%" /></div>
                <div className="col-span-2"><SubmitButton disabled={!canWork}>保存采集并进入诊断</SubmitButton></div>
              </form>
            )}
          </Panel>

          {/* 第 2 步 诊断 */}
          <Panel title="STEP 2 · 诊断（品牌顾问出具经营诊断报告）">
            <form action={runStepAction} className="flex gap-3 items-end">
              <input type="hidden" name="id" value={w.id} />
              <input type="hidden" name="material" value="diagnosis" />
              <input type="hidden" name="agent" value="brand" />
              <SubmitButton disabled={!canWork || stepIdx < 1} pendingText="品牌顾问诊断中…">生成经营诊断报告</SubmitButton>
              {stepIdx < 1 && <span className="text-xs text-amber-600">需先完成采集</span>}
            </form>
          </Panel>

          {/* 第 3 步 样片生成 */}
          <Panel title="STEP 3 · 样片生成（五大员工任选产出）" desc="生成样片并自动提交验收；验收通过前批量生产保持锁定">
            <form action={makeSampleAction} className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
              <input type="hidden" name="id" value={w.id} />
              <div>
                <label className="label">员工</label>
                <select name="agent" className="input">{Object.entries(AGENTS).map(([k, a]) => <option key={k} value={k}>{a.name}</option>)}</select>
              </div>
              <div>
                <label className="label">样片物料</label>
                <select name="material" className="input">
                  {["video_script", "moments", "poster", "campaign", "scripts", "faq"].map((m) => <option key={m} value={m}>{MATERIAL_TYPES[m]}</option>)}
                </select>
              </div>
              <div className="flex items-center gap-2 pb-2">
                <input type="checkbox" name="ab" id="ab" className="w-4 h-4" />
                <label htmlFor="ab" className="text-xs">A/B 对照版</label>
              </div>
              <SubmitButton disabled={!canWork || stepIdx < 2} pendingText="生成引擎运行中…">生成样片并提交验收</SubmitButton>
            </form>
            {stepIdx < 2 && <p className="text-xs text-amber-600 mt-2">需先完成诊断</p>}
          </Panel>

          {/* 第 4 步 验收 */}
          <Panel title="STEP 4 · 样片验收（商家/区县/总部）" desc="通过后方可批量生产；驳回自动回到生成环节">
            {!sample ? <p className="text-sm text-slate-400">尚未提交样片。</p> : (
              <>
                <div className="bg-slate-50 rounded-lg p-4 mb-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge color="indigo">{MATERIAL_TYPES[sample.type] || sample.type}</Badge>
                    <span className="text-sm font-medium">{sample.title}</span>
                    {sample.winner && <Badge color="green">{sample.winner} 案胜出</Badge>}
                    {sample.approved && <Badge color="green">验收通过</Badge>}
                  </div>
                  {sample.variants ? (
                    <div className="grid md:grid-cols-2 gap-3">
                      {sample.variants.map((v: any) => (
                        <div key={v.tag} className="border border-slate-200 rounded-lg p-3">
                          <div className="flex items-center gap-2 mb-1.5">
                            <Badge color={v.tag === "A" ? "blue" : "violet"}>{v.tag} 案 · {AGENTS[v.agent as keyof typeof AGENTS]?.name || v.agent}</Badge>
                          </div>
                          <pre className="whitespace-pre-wrap text-xs text-slate-700 max-h-60 overflow-y-auto">{v.content}</pre>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <pre className="whitespace-pre-wrap text-sm text-slate-700">{sample.content}</pre>
                  )}
                </div>
                {!sample.approved && w.status !== "sample_rejected" && canReview && (
                  <div className="flex gap-2">
                    <form action={reviewSampleAction} className="flex gap-2 items-center">
                      <input type="hidden" name="id" value={w.id} /><input type="hidden" name="pass" value="1" />
                      {sample.variants && (<><label className="text-xs">胜出：</label>
                        <select name="winner" className="input w-24 py-1.5 text-xs"><option value="A">A 案</option><option value="B">B 案</option></select></>)}
                      <SubmitButton className="btn-primary" pendingText="…">验收通过</SubmitButton>
                    </form>
                    <form action={reviewSampleAction} className="flex gap-2"><input type="hidden" name="id" value={w.id} /><input type="hidden" name="pass" value="0" /><input name="note" className="input" placeholder="驳回原因" style={{ width: 220 }} /><SubmitButton className="btn-danger" pendingText="…">驳回</SubmitButton></form>
                  </div>
                )}
                {w.status === "sample_rejected" && <div className="text-sm text-rose-600">样片已驳回，请在 STEP 3 重新生成。</div>}
              </>
            )}
          </Panel>

          {/* 第 5 步 批量生产与交付 */}
          <Panel title="STEP 5 · 批量生产与交付" desc="🚫 红线：样片未验收，批量生产按钮保持禁用（验收驱动生产）">
            <div className="flex flex-wrap gap-3 items-end">
              <form action={runStepAction} className="flex gap-3 items-end">
                <input type="hidden" name="id" value={w.id} />
                <input type="hidden" name="material" value="batch" />
                <SubmitButton disabled={!sampleApproved || !canWork} pendingText="光体通道批量生产中（4 类物料）…">批量生产（脚本×10/朋友圈/海报×4/话术）</SubmitButton>
              </form>
              <form action={acceptWorkorderAction}><input type="hidden" name="id" value={w.id} /><SubmitButton className="btn-ghost" disabled={!canReview || materials.length === 0} pendingText="…">批量验收通过</SubmitButton></form>
              <form action={deliverWorkorderAction}><input type="hidden" name="id" value={w.id} /><SubmitButton className="btn-ghost" disabled={!canReview || w.status === "delivered"} pendingText="…">确认交付客户</SubmitButton></form>
              {!sampleApproved && <span className="text-xs text-rose-500 self-center">🔒 样片未验收，批量生产已锁定</span>}
            </div>
          </Panel>

          {/* 效果回流（商家 P0） */}
          <Panel title="效果回流（实测转化率 vs 基准）" desc="每周由商家/OPC 回填实际数据，系统自动计算漏斗转化率并与县域基准对照">
            {metrics.length === 0 ? <p className="text-sm text-slate-400 mb-3">暂无回流数据——建议每周五回填一次。</p> : (
              <div className="overflow-x-auto mb-4">
                <table className="w-full text-xs">
                  <thead><tr><th className="th">月份</th><th className="th">曝光</th><th className="th">咨询(率)</th><th className="th">到店(率)</th><th className="th">成交(率)</th><th className="th">复购</th><th className="th">转介绍</th></tr></thead>
                  <tbody>
                    {metrics.map((m: any) => (
                      <tr key={m.id}>
                        <td className="td">{m.month}</td>
                        <td className="td">{m.exposure}</td>
                        <td className="td">{m.inquiries}（{m.exposure ? Math.round((m.inquiries / m.exposure) * 100) : 0}%）</td>
                        <td className="td">{m.visits}（{m.inquiries ? Math.round((m.visits / m.inquiries) * 100) : 0}%）</td>
                        <td className="td">{m.deals}（{m.visits ? Math.round((m.deals / m.visits) * 100) : 0}%）</td>
                        <td className="td">{m.repeat_cnt}</td>
                        <td className="td">{m.referral_cnt}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <form action={saveMetricAction} className="grid grid-cols-3 md:grid-cols-7 gap-2 items-end">
              <input type="hidden" name="wo_id" value={w.id} />
              <div><label className="label">月份</label><input name="month" className="input py-1.5 text-xs" placeholder="2026-09" defaultValue={new Date().toISOString().slice(0, 7)} /></div>
              <div><label className="label">曝光</label><input name="exposure" type="number" className="input py-1.5 text-xs" /></div>
              <div><label className="label">咨询</label><input name="inquiries" type="number" className="input py-1.5 text-xs" /></div>
              <div><label className="label">到店</label><input name="visits" type="number" className="input py-1.5 text-xs" /></div>
              <div><label className="label">成交</label><input name="deals" type="number" className="input py-1.5 text-xs" /></div>
              <div><label className="label">复购/转介绍</label><div className="flex gap-1"><input name="repeat_cnt" type="number" className="input py-1.5 text-xs" placeholder="复购" /><input name="referral_cnt" type="number" className="input py-1.5 text-xs" placeholder="转介" /></div></div>
              <SubmitButton className="btn-ghost btn-sm" pendingText="…">回填数据</SubmitButton>
            </form>
          </Panel>
        </>
      ) : (
        /* 政企 10 步 */
        <Panel title="政企专项 · 10 步全流程" desc="高清算力通道 · 分阶段验收 · 成套打包交付（政府客户无系统登录权限，由区县运营代为推进）">
          <div className="space-y-3">
            {GOV_STEPS.map((s, i) => {
              const done = w.gov_step > s.idx;
              const current = w.gov_step === s.idx || (w.gov_step === 0 && i === 0);
              const note = (payload.gov_notes || {})[s.idx];
              return (
                <div key={s.idx} className={`border rounded-lg p-4 ${current ? "border-indigo-300 bg-indigo-50/40" : done ? "border-emerald-200 bg-emerald-50/30" : "border-slate-200"}`}>
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${done ? "bg-emerald-500 text-white" : current ? "bg-amber-400 text-white" : "bg-slate-200 text-slate-500"}`}>{s.idx}</span>
                      <div>
                        <div className="text-sm font-semibold">{s.name} <Badge color={s.kind === "generate" ? "violet" : "blue"}>{s.kind === "generate" ? "AI 产出" : "资料/验收"}</Badge></div>
                        <div className="text-xs text-slate-500">{s.desc}</div>
                      </div>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      {s.kind === "generate" && canWork && (
                        <form action={govStepAction}>
                          <input type="hidden" name="id" value={w.id} /><input type="hidden" name="step" value={s.idx} /><input type="hidden" name="op" value="generate" />
                          <SubmitButton className="btn-primary btn-sm" pendingText="生成中…">生成物料</SubmitButton>
                        </form>
                      )}
                      {s.kind === "form" && canWork && (
                        <form action={govStepAction} className="flex gap-2">
                          <input type="hidden" name="id" value={w.id} /><input type="hidden" name="step" value={s.idx} /><input type="hidden" name="op" value="note" />
                          <input name="note" defaultValue={note} className="input py-1.5 text-xs" placeholder="填写提交/验收说明" style={{ width: 220 }} />
                          <SubmitButton className="btn-ghost btn-sm" pendingText="…">提交记录</SubmitButton>
                        </form>
                      )}
                      {canReview && s.idx >= w.gov_step && s.idx < 10 && (
                        <form action={govStepAction}>
                          <input type="hidden" name="id" value={w.id} /><input type="hidden" name="step" value={s.idx} /><input type="hidden" name="op" value="advance" />
                          <SubmitButton className="btn-ghost btn-sm" pendingText="…">验收通过 → 下一步</SubmitButton>
                        </form>
                      )}
                    </div>
                  </div>
                  {note && <div className="text-xs text-slate-500 mt-2 bg-white rounded px-2 py-1 inline-block">备注：{note}</div>}
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      {/* 物料池 */}
      <Panel title={`交付物料池（${materials.length} 件）`} desc="全部物料经敏感词过滤与 AI 数字水印；政企物料隔离存放于政企分库">
        {materials.length === 0 ? <p className="text-sm text-slate-400">暂无物料</p> : (
          <div className="space-y-2">
            {materials.map((m, i) => (
              <details key={i} className="border border-slate-200 rounded-lg">
                <summary className="px-4 py-2.5 cursor-pointer text-sm flex items-center gap-2 flex-wrap">
                  <Badge color="blue">{MATERIAL_TYPES[m.type] || m.type}</Badge>
                  <span className="font-medium">{m.title}</span>
                  {m.via && <Badge color={m.via === "live" ? "green" : "gray"}>{m.via === "live" ? "实时模型" : "模板引擎"}</Badge>}
                  {m.govStep && <Badge color="violet">政企第 {m.govStep} 步</Badge>}
                  <span className="text-xs text-slate-400 ml-auto">{m.ts}</span>
                </summary>
                <pre className="px-4 pb-4 whitespace-pre-wrap text-sm text-slate-700 max-h-96 overflow-y-auto">{m.content}</pre>
              </details>
            ))}
          </div>
        )}
        {canWork && (
          <form action={saveMaterialAction} className="mt-4 flex flex-wrap gap-2 items-end">
            <input type="hidden" name="workorder_id" value={w.id} />
            <input type="hidden" name="county_id" value={w.county_id} />
            <input type="hidden" name="scope" value={isGov ? "gov" : "normal"} />
            <input type="hidden" name="kind" value="copy" />
            <div className="flex-1 min-w-[180px]"><label className="label">素材登记（标题）</label><input name="title" className="input" placeholder="如：门店实拍素材 20 张" /></div>
            <div className="flex-1 min-w-[240px]"><label className="label">内容/说明</label><input name="content" className="input" placeholder="素材分库登记说明" /></div>
            <SubmitButton className="btn-ghost">存入素材{isGov ? "政企" : "普通"}分库</SubmitButton>
          </form>
        )}
      </Panel>

      {/* 时间线 */}
      <Panel title="交付时间线">
        <div className="space-y-2">
          {timeline.map((t: any, i: number) => (
            <div key={i} className="text-sm flex gap-3">
              <span className="text-xs text-slate-400 shrink-0 w-32">{t.ts}</span>
              <span className="text-slate-700">{t.event}</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
