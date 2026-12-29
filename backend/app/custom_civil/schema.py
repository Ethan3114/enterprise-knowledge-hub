"""土建施工方案定制应用数据表。

全部表通过 CREATE TABLE IF NOT EXISTS 在 init_db() 自动建表，不影响已有表数据。
"""

CIVIL_SCHEMA = """
-- 项目专属资料（方案/应用内上传的图纸说明、地勘、合同、规范等，支持快速解析与 MinerU 精洗）
CREATE TABLE IF NOT EXISTS civil_docs (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  size INTEGER NOT NULL DEFAULT 0,
  page_count INTEGER NOT NULL DEFAULT 0,
  char_count INTEGER NOT NULL DEFAULT 0,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  parse_mode TEXT NOT NULL DEFAULT 'fast',
  status TEXT NOT NULL DEFAULT 'processing',
  error TEXT NOT NULL DEFAULT '',
  source_upload_id TEXT,
  created_by TEXT,
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_civil_docs_app ON civil_docs(app_id, created_at);

-- 项目资料切段（约 800 字/段，相邻重叠 100 字）
CREATE TABLE IF NOT EXISTS civil_chunks (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL,
  doc_id TEXT NOT NULL REFERENCES civil_docs(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  char_count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_civil_chunks_app ON civil_chunks(app_id, doc_id);

-- 施工方案主表
CREATE TABLE IF NOT EXISTS civil_plans (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL,
  title TEXT NOT NULL,
  div1 TEXT NOT NULL,
  div2 TEXT NOT NULL,
  div3 TEXT NOT NULL,
  engineering_path TEXT NOT NULL,
  target_words INTEGER NOT NULL DEFAULT 12000,
  requirements TEXT NOT NULL DEFAULT '',
  kb_ids TEXT NOT NULL DEFAULT '[]',
  model_config_id TEXT,
  status TEXT NOT NULL DEFAULT 'outline',
  current_step TEXT NOT NULL DEFAULT '',
  current_chapter_no INTEGER NOT NULL DEFAULT 0,
  current_rewrite_no INTEGER NOT NULL DEFAULT 0,
  outline_json TEXT NOT NULL DEFAULT '[]',
  truth_base_json TEXT,
  user_notices_json TEXT NOT NULL DEFAULT '[]',
  error TEXT NOT NULL DEFAULT '',
  outline_ms INTEGER NOT NULL DEFAULT 0,
  writing_ms INTEGER NOT NULL DEFAULT 0,
  created_by TEXT,
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_civil_plans_app ON civil_plans(app_id, updated_at);

-- 方案章节表（逐章定稿、支持断点续跑、original_body 锁定 AI 原稿以计算改动比例）
CREATE TABLE IF NOT EXISTS civil_chapters (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL REFERENCES civil_plans(id) ON DELETE CASCADE,
  chapter_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  key_points_json TEXT NOT NULL DEFAULT '[]',
  data_needed_json TEXT NOT NULL DEFAULT '[]',
  suggested_words INTEGER NOT NULL DEFAULT 1200,
  body TEXT NOT NULL DEFAULT '',
  original_body TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  last_ending TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  audit_json TEXT,
  rewrite_count INTEGER NOT NULL DEFAULT 0,
  truncated INTEGER NOT NULL DEFAULT 0,
  retrieved_json TEXT NOT NULL DEFAULT '[]',
  missing_json TEXT NOT NULL DEFAULT '[]',
  user_notice TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  UNIQUE(plan_id, chapter_id)
);
CREATE INDEX IF NOT EXISTS idx_civil_chapters_plan ON civil_chapters(plan_id, chapter_id);

-- 模型调用全量运行日志（每次调用记一条：步骤、章号、第几次、完整输入输出、耗时）
CREATE TABLE IF NOT EXISTS civil_llm_logs (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL REFERENCES civil_plans(id) ON DELETE CASCADE,
  step TEXT NOT NULL,
  chapter_id INTEGER,
  attempt INTEGER NOT NULL DEFAULT 1,
  model_name TEXT NOT NULL DEFAULT '',
  prompt_text TEXT NOT NULL DEFAULT '',
  response_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ok',
  error TEXT NOT NULL DEFAULT '',
  duration_ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_civil_logs_plan ON civil_llm_logs(plan_id, created_at);

-- 业务埋点（E1 大纲生成完成 / E2 全文生成完成 / E3 导出与采纳率改动比例）
CREATE TABLE IF NOT EXISTS civil_metrics (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL REFERENCES civil_plans(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_civil_metrics_plan ON civil_metrics(plan_id, event);
"""
