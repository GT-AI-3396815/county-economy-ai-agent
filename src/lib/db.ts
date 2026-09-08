import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import fs from "node:fs";

let _db: InstanceType<typeof DatabaseSync> | null = null;

export function db() {
  if (_db) return _db;
  const dir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  _db = new DatabaseSync(path.join(dir, "app.db"));
  _db.exec("PRAGMA journal_mode = WAL;");
  initSchema(_db);
  return _db;
}

function initSchema(db: InstanceType<typeof DatabaseSync>) {
  db.exec(`
  CREATE TABLE IF NOT EXISTS users(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    region_code TEXT,
    status TEXT DEFAULT 'active',
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS sessions(
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS counties(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    province TEXT NOT NULL,
    city TEXT,
    population_wan REAL DEFAULT 0,
    gdp_yi REAL DEFAULT 0,
    econ_grade TEXT DEFAULT 'C',
    tertiary_ratio REAL DEFAULT 50,
    specialties TEXT DEFAULT '',
    intangible TEXT DEFAULT '',
    tourism TEXT DEFAULT '',
    firms TEXT DEFAULT '',
    supporting TEXT DEFAULT '',
    analysis TEXT DEFAULT '',
    order_count INTEGER DEFAULT 0,
    px INTEGER DEFAULT 0,
    py INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS industries(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    pains TEXT DEFAULT '[]',
    agent_features TEXT DEFAULT '{}',
    keywords TEXT DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS launch_systems(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    owner_agent TEXT NOT NULL,
    summary TEXT,
    framework TEXT,
    deliverables TEXT DEFAULT '[]',
    sort INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS merchants(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    industry_code TEXT,
    county_id INTEGER,
    owner_name TEXT,
    phone TEXT,
    status TEXT DEFAULT 'prospect',
    signed_at TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS gov_projects(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    track TEXT,
    county_id INTEGER,
    contact TEXT,
    phone TEXT,
    status TEXT DEFAULT 'interviewing',
    signed_at TEXT,
    amount REAL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS orders(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    no TEXT UNIQUE NOT NULL,
    kind TEXT NOT NULL DEFAULT 'merchant',
    merchant_id INTEGER,
    gov_project_id INTEGER,
    county_id INTEGER,
    industry_code TEXT,
    plan_name TEXT,
    amount REAL DEFAULT 0,
    months INTEGER DEFAULT 12,
    plan_json TEXT DEFAULT '{}',
    status TEXT DEFAULT 'draft',
    finance_status TEXT DEFAULT 'unbilled',
    acceptance_required INTEGER DEFAULT 1,
    note TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now','localtime')),
    signed_at TEXT
  );
  CREATE TABLE IF NOT EXISTS order_items(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    month INTEGER NOT NULL,
    material TEXT NOT NULL,
    planned_qty INTEGER DEFAULT 0,
    done_qty INTEGER DEFAULT 0,
    accepted_qty INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS workorders(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    no TEXT UNIQUE NOT NULL,
    kind TEXT NOT NULL DEFAULT 'normal',
    order_id INTEGER,
    gov_project_id INTEGER,
    county_id INTEGER,
    industry_code TEXT,
    track TEXT,
    title TEXT,
    status TEXT DEFAULT 'open',
    step_index INTEGER DEFAULT 0,
    gov_step INTEGER DEFAULT 0,
    payload TEXT DEFAULT '{}',
    sample TEXT,
    materials TEXT DEFAULT '[]',
    timeline TEXT DEFAULT '[]',
    opc_id INTEGER,
    created_by INTEGER,
    created_at TEXT DEFAULT (datetime('now','localtime')),
    updated_at TEXT DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS assets(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    scope TEXT DEFAULT 'normal',
    county_id INTEGER,
    kind TEXT,
    title TEXT,
    content TEXT,
    workorder_id INTEGER,
    opc_id INTEGER,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS leads(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    name TEXT NOT NULL,
    phone TEXT,
    county TEXT,
    industry TEXT,
    note TEXT,
    status TEXT DEFAULT 'new',
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS api_config(
    id INTEGER PRIMARY KEY CHECK (id = 1),
    enabled INTEGER DEFAULT 0,
    base_url TEXT DEFAULT 'https://open.bigmodel.cn/api/paas/v4',
    api_key TEXT DEFAULT '',
    model TEXT DEFAULT 'glm-4-flash',
    channel_normal TEXT DEFAULT 'standard',
    channel_gov TEXT DEFAULT 'hd',
    watermark TEXT DEFAULT 'AI生成 · 县域经济AI智能体系统',
    export_control INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS api_logs(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts TEXT DEFAULT (datetime('now','localtime')),
    kind TEXT,
    model TEXT,
    endpoint TEXT,
    status TEXT,
    latency_ms INTEGER,
    est_cost REAL DEFAULT 0,
    chars INTEGER DEFAULT 0,
    workorder_id INTEGER,
    error TEXT,
    retried INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS audit_logs(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts TEXT DEFAULT (datetime('now','localtime')),
    username TEXT,
    role TEXT,
    action TEXT,
    target TEXT,
    detail TEXT
  );
  CREATE TABLE IF NOT EXISTS sensitive_words(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word TEXT UNIQUE NOT NULL,
    level TEXT DEFAULT 'block',
    replacement TEXT DEFAULT '**'
  );
  CREATE TABLE IF NOT EXISTS meta(
    key TEXT PRIMARY KEY,
    value TEXT
  );
  CREATE TABLE IF NOT EXISTS county_leaders(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    county_id INTEGER NOT NULL,
    position TEXT NOT NULL,
    name TEXT NOT NULL,
    source TEXT DEFAULT '官网核实',
    updated_at TEXT DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS initiatives(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    county_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    owner TEXT DEFAULT '',
    progress INTEGER DEFAULT 0,
    status TEXT DEFAULT 'green',
    target_date TEXT DEFAULT '',
    updated_at TEXT DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS wo_metrics(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    wo_id INTEGER NOT NULL,
    month TEXT NOT NULL,
    exposure INTEGER DEFAULT 0,
    inquiries INTEGER DEFAULT 0,
    visits INTEGER DEFAULT 0,
    deals INTEGER DEFAULT 0,
    repeat_cnt INTEGER DEFAULT 0,
    referral_cnt INTEGER DEFAULT 0,
    updated_at TEXT DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS case_studies(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    industry_code TEXT NOT NULL,
    county TEXT NOT NULL,
    province TEXT DEFAULT '',
    title TEXT NOT NULL,
    playbook TEXT DEFAULT '',
    metrics TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS merchant_surveys(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    county_name TEXT, industry TEXT, merchant TEXT, owner TEXT,
    phone TEXT, years TEXT, emp_count TEXT, monthly_rev TEXT,
    avg_ticket TEXT, sources TEXT, pains TEXT, needs TEXT,
    goal TEXT, extra TEXT, answers TEXT, plan TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS county_assignments(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    county_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    role TEXT DEFAULT 'opc',
    assigned_by TEXT DEFAULT '',
    assigned_at TEXT DEFAULT (datetime('now','localtime')),
    UNIQUE(county_id, user_id)
  );
  `);
  // 增量迁移：县域档案扩展字段（1836 全量建档 · 真实行政版图版）
  const cols: [string, string][] = [
    ["code", "TEXT DEFAULT ''"],
    ["region", "TEXT DEFAULT ''"],
    ["real_x", "REAL DEFAULT 0"],
    ["real_y", "REAL DEFAULT 0"],
    ["structure", "TEXT DEFAULT ''"],
    ["city_stats", "TEXT DEFAULT '{}'"],
    ["culture", "TEXT DEFAULT ''"],
    ["geography", "TEXT DEFAULT '{}'"],
    ["gov", "TEXT DEFAULT '{}'"],
    ["judgment", "TEXT DEFAULT '{}'"],
    ["data_version", "TEXT DEFAULT 'v2026Q3'"],
    ["updated_at", "TEXT DEFAULT ''"],
    ["gov_website", "TEXT DEFAULT ''"],
  ];
  for (const [col, def] of cols) {
    try { db.exec(`ALTER TABLE counties ADD COLUMN ${col} ${def};`); } catch { /* 列已存在 */ }
  }
}
