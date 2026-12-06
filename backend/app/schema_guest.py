"""匿名访问的「续答凭证」表（B1）。

分享链接 / 对外 API 的访问者没有登录。流程或 Agent 跑到一半停下来等他填写、选择、确认时，
给他一张凭证（一次性随机串，库里只存哈希）：凭它只能续答自己的那一次运行，过期或运行结束就作废。
Agent 的运行进度（state）也存在这张表里；Chat Flow 的进度仍在 flow_runs 里。
"""

GUEST_SCHEMA = """
CREATE TABLE IF NOT EXISTS guest_runs (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  app_id TEXT NOT NULL,
  channel TEXT NOT NULL,
  source_id TEXT NOT NULL,
  token_hash TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'waiting',
  state TEXT NOT NULL DEFAULT '',
  resumes INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_guest_runs_source ON guest_runs(source_id, status);
"""
