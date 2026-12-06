"""评测与运营（M5）新增的数据表。

和前几个阶段一样用 CREATE TABLE IF NOT EXISTS，老数据库启动时自动补上，不动原有数据。
  评测：eval_cases（评测用例）、eval_runs（一次评测）、eval_results（每道题的结果）、eval_settings（发布拦截开关）
  对外：share_links（免登录分享链接）、api_keys（对外 API 密钥）、api_key_usage（密钥每天用了多少）
  检索缓存：kb_epoch（知识库「版本号」，内容一变就加 1，内存缓存靠它判断要不要作废）
"""

EVAL_SCHEMA = """
-- 评测用例：一道题 = 问题 + 期望要点（给「裁判」看）+ 若干条规则断言。属于某个应用。
CREATE TABLE IF NOT EXISTS eval_cases (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  input TEXT NOT NULL,
  fields TEXT NOT NULL DEFAULT '{}',
  expected TEXT NOT NULL DEFAULT '',
  assertions TEXT NOT NULL DEFAULT '[]',
  source TEXT NOT NULL DEFAULT 'manual',
  source_log_id TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_eval_cases_app ON eval_cases(app_id, created_at);

-- 一次评测：评的是应用的哪个版本（0 表示当前草稿）。config_hash 是被评配置的指纹，
-- 发布时用它判断「这次评测评的正是现在要发布的草稿」。
CREATE TABLE IF NOT EXISTS eval_runs (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
  version_no INTEGER NOT NULL DEFAULT 0,
  config_hash TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'running',
  total INTEGER NOT NULL DEFAULT 0,
  done INTEGER NOT NULL DEFAULT 0,
  passed INTEGER NOT NULL DEFAULT 0,
  avg_ms INTEGER NOT NULL DEFAULT 0,
  score REAL,
  judged INTEGER NOT NULL DEFAULT 0,
  tokens INTEGER NOT NULL DEFAULT 0,
  judge_mode TEXT NOT NULL DEFAULT 'auto',
  error TEXT NOT NULL DEFAULT '',
  started_by TEXT,
  started_by_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  finished_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_eval_runs_app ON eval_runs(app_id, created_at);

-- 每道题在这次评测里的结果。题目的文字当时就抄一份，以后用例被改了、删了，老报告依然看得懂。
CREATE TABLE IF NOT EXISTS eval_results (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES eval_runs(id) ON DELETE CASCADE,
  case_id TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  case_name TEXT NOT NULL,
  input TEXT NOT NULL,
  expected TEXT NOT NULL DEFAULT '',
  passed INTEGER NOT NULL DEFAULT 0,
  score REAL,
  output TEXT NOT NULL DEFAULT '',
  citations TEXT NOT NULL DEFAULT '[]',
  tools TEXT NOT NULL DEFAULT '[]',
  checks TEXT NOT NULL DEFAULT '[]',
  judge TEXT NOT NULL DEFAULT '',
  handoff INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  tokens INTEGER NOT NULL DEFAULT 0,
  error TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_eval_results_run ON eval_results(run_id, position);

-- 「评测不达标则拦截发布」开关：每个应用一行，没有这行就是没开。
CREATE TABLE IF NOT EXISTS eval_settings (
  app_id TEXT PRIMARY KEY REFERENCES apps(id) ON DELETE CASCADE,
  gate_enabled INTEGER NOT NULL DEFAULT 0,
  min_pass_rate INTEGER NOT NULL DEFAULT 80,
  updated_by TEXT,
  updated_at TEXT NOT NULL
);

-- 分享链接：免登录就能用某个应用。token_hash 用来查找；token_enc 是加密后的链接码，
-- 让应用的编辑者以后还能再复制链接（接口只给有编辑权限的人）。
CREATE TABLE IF NOT EXISTS share_links (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT '',
  token_hash TEXT NOT NULL UNIQUE,
  token_enc TEXT NOT NULL,
  expires_at TEXT,
  max_uses INTEGER,
  uses INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  revoked_at TEXT,
  last_used_at TEXT,
  write_tools TEXT NOT NULL DEFAULT 'off',
  created_by TEXT,
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_share_links_app ON share_links(app_id, created_at);

-- 对外 API 密钥：只存哈希，明文只在创建那一刻显示一次。key_prefix + key_hint 是页面上看到的「zs-app-····3f2a」。
CREATE TABLE IF NOT EXISTS api_keys (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  key_prefix TEXT NOT NULL,
  key_hint TEXT NOT NULL,
  daily_token_quota INTEGER,
  rate_limit_per_min INTEGER NOT NULL DEFAULT 30,
  revoked_at TEXT,
  last_used_at TEXT,
  write_tools TEXT NOT NULL DEFAULT 'off',
  created_by TEXT,
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_api_keys_app ON api_keys(app_id, created_at);

-- 密钥每天的用量（按本地日期），用来做「每天 token 额度」。
CREATE TABLE IF NOT EXISTS api_key_usage (
  key_id TEXT NOT NULL REFERENCES api_keys(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  tokens INTEGER NOT NULL DEFAULT 0,
  calls INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (key_id, day)
);

-- 知识库「版本号」：分块、文档名、文档标签、知识库名一变，对应知识库的版本号就加 1。
-- 检索用的内存向量缓存按它判断缓存还新不新鲜，所以不管从哪条路径改了数据都不会读到旧内容。
-- 触发器只盯「会影响检索结果」的字段，被引用次数（hit_count）变化不会让缓存作废。
CREATE TABLE IF NOT EXISTS kb_epoch (
  kb_id TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0
);
"""

# 触发器要在所有「补字段」的升级做完以后再建（它们引用 title_path 等后加的字段），所以单独放，由 store._migrate 最后执行。
EPOCH_TRIGGERS = [
    """
CREATE TRIGGER IF NOT EXISTS trg_epoch_chunk_insert AFTER INSERT ON chunks
BEGIN
  INSERT INTO kb_epoch(kb_id, n) VALUES (NEW.knowledge_base_id, 1)
  ON CONFLICT(kb_id) DO UPDATE SET n = n + 1;
END;
    """,
    """
CREATE TRIGGER IF NOT EXISTS trg_epoch_chunk_delete AFTER DELETE ON chunks
BEGIN
  INSERT INTO kb_epoch(kb_id, n) VALUES (OLD.knowledge_base_id, 1)
  ON CONFLICT(kb_id) DO UPDATE SET n = n + 1;
END;
    """,
    """
CREATE TRIGGER IF NOT EXISTS trg_epoch_chunk_update
AFTER UPDATE OF content, location, embedding, embedding_dim, tags, title_path, context_text, token_count, document_id
ON chunks
BEGIN
  INSERT INTO kb_epoch(kb_id, n) VALUES (NEW.knowledge_base_id, 1)
  ON CONFLICT(kb_id) DO UPDATE SET n = n + 1;
END;
    """,
    """
CREATE TRIGGER IF NOT EXISTS trg_epoch_document_update AFTER UPDATE OF name, metadata ON documents
BEGIN
  INSERT INTO kb_epoch(kb_id, n) VALUES (NEW.knowledge_base_id, 1)
  ON CONFLICT(kb_id) DO UPDATE SET n = n + 1;
END;
    """,
    """
CREATE TRIGGER IF NOT EXISTS trg_epoch_kb_update AFTER UPDATE OF name ON knowledge_bases
BEGIN
  INSERT INTO kb_epoch(kb_id, n) VALUES (NEW.id, 1)
  ON CONFLICT(kb_id) DO UPDATE SET n = n + 1;
END;
    """,
]
