// 存量库动态补种：督办工程示例 + 行业标杆案例库（幂等）
import { db } from "./db";

let done = false;
export function ensureSeedExtras() {
  if (done) return;
  done = true;
  const d = db();
  const cnt = (s: string, ...a: any[]) => (d.prepare(s).get(...a) as any)?.c ?? 0;

  // —— 十大工程督办示例（给有政企项目的县初始化） ——
  if (cnt("SELECT COUNT(*) c FROM initiatives") === 0) {
    const govCounties = d.prepare("SELECT g.county_id, c.name FROM gov_projects g JOIN counties c ON c.id=g.county_id WHERE g.county_id IS NOT NULL LIMIT 3").all() as any[];
    const ins = d.prepare("INSERT INTO initiatives(county_id,name,owner,progress,status,target_date) VALUES (?,?,?,?,?,?)");
    const TEN = [
      ["公共品牌建设工程", "品牌专班"], ["县域内容中台工程", "融媒体/商务局"], ["标准基地建设工程", "农业农村局"],
      ["精深加工跃升工程", "工信局"], ["冷链物流贯通工程", "发改局/供销社"], ["电商矩阵培育工程", "商务局"],
      ["文旅节庆引爆工程", "文旅局"], ["数字基建覆盖工程", "大数据局"], ["金融活水滴灌工程", "金融办"], ["人才雁归工程", "组织部/人社局"],
    ];
    let k = 0;
    for (const gc of govCounties) {
      TEN.forEach(([n, o], i) => {
        const progress = Math.max(5, Math.min(96, 20 + ((k * 37 + i * 13) % 75)));
        const status = progress >= 80 ? "green" : progress >= 40 ? (i % 5 === 0 ? "yellow" : "green") : (i % 3 === 0 ? "yellow" : i % 7 === 0 ? "red" : "green");
        ins.run(gc.county_id, n, o, progress, status, i < 4 ? "2026-12-31" : "2027-06-30");
      });
      k++;
    }
  }

  // —— 行业标杆案例库（真实知名县域案例 · 打法摘要） ——
  if (cnt("SELECT COUNT(*) c FROM case_studies") === 0) {
    const ins = d.prepare("INSERT INTO case_studies(industry_code,county,province,title,playbook,metrics) VALUES (?,?,?,?,?,?)");
    const CASES: [string, string, string, string, string, string][] = [
      ["huoguo", "柳州市", "广西", "螺蛳粉：从街边小吃到 600 亿产业", "标准先行（袋装螺蛳粉工艺标准）→ 政府背书产业园 → 全网恶搞式传播（臭出圈）→ 供应链 split：米粉/酸笋/腐竹分包到农", "全产业链 600 亿+，带动 30 万就业"],
      ["dianshang", "曹县", "山东", "汉服：演出服转型原创汉服的换道超车", "抖音直播间产业带扶持 → 从伴娘服改版汉服（7 天打版）→ 县政府与平台共建产业带专区 → 镇级代工厂柔性快反", "全国约 50% 市场份额，销售额超 70 亿"],
      ["nongjiale", "安吉县", "浙江", "民宿：绿水青山的住宿化变现", "生态立法守护本底 → 统一民宿等级与消防标准 → 上海客源地定向营销 → 集群注册+村集体入股", "营收超百亿，村集体年均增收 80 万+"],
      ["shuichan", "盱眙县", "江苏", "小龙虾：一只虾的节庆产业化", "龙虾节连续 20+ 届形成品牌资产 → 协会统一定价口径 → 冷链与调料包标准化外销", "品牌价值 200 亿+，节庆拉动消费数亿/年"],
      ["wenchuang", "沙县", "福建", "小吃：夫妻店的集团军作战", "政府集团注册商标 → 标准化SKU（拌面/扁肉/炖罐）→ 门头统一授权 → 集团军输出到全国县级市场", "门店 8.8 万家，年营业额 500 亿+"],
      ["jiaju", "德化县", "福建", "陶瓷：世界陶瓷之都的电商化", "大师瓷树品牌高度 → 日用瓷电商走量 → 直播基地+快反供应链 → 国家级展会定点", "产值 500 亿+，电商占比过半"],
      ["lvyou", "婺源县", "江西", "文旅：全域旅游的油菜花经济学", "整体租赁开发模式（篁岭样本）→ 晒秋视觉符号成为传播资产 → 四季线路对冲淡旺季", "旅游人次 2000 万+/年"],
      ["guoshu", "五常市", "黑龙江", "大米：地理标志的溢价保卫战", "三产融合溯源（一物一码）→ 品牌授权防伪 → 会员制认购+订单农业", "品牌价值 700 亿+，溢价 5 倍+"],
      ["fuzhuang", "义乌市", "浙江", "小商品：市场采购贸易的制度创新", "市场采购贸易方式试点（通关/外汇便利）→ 商户数字化改造 → 博览会定档", "出口 4000 亿+/年"],
      ["meifa", "诸暨市", "浙江", "袜业：一副袜子的全球细分冠军", "大唐袜业集群分工（一夜起 8000 家袜机）→ 电商直播选品中心 → 标准制定权", "全国 70%+ 产量，出口 150 国"],
      ["kouqiang", "通策样本县", "浙江", "口腔连锁县域下沉：高客单的信任打法", "县医院合作品牌科 → 种牙直播案例库 → 分期方案降低门槛", "县域种植牙客单转化率提升 3 倍"],
      ["hunjing", "丽江样本", "云南", "婚旅融合：把婚礼办成旅游产品", "旅拍基地集群 → 一站式套餐（拍摄+酒店+仪式）→ 短视频种草定向投放到订婚人群", "婚纱旅拍客单 8000 元+，年 30 万对"],
    ];
    for (const [code, county, province, title, playbook, metrics] of CASES) ins.run(code, county, province, title, playbook, metrics);
  }
}
