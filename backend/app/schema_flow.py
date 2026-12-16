"""Chat Flow 运行记录表（M6b）。

一条记录 = 流程的一次运行（整体调试、对话里的一轮、评测里的一题都会留一条）。
state 是纯 JSON：变量池、还没执行的节点、等用户填写的内容……都在里面，所以流程停下来等人时
即使刷新页面甚至重启服务，也能从 state 接着跑。
"""

FLOW_SCHEMA = """
CREATE TABLE IF NOT EXISTS flow_runs (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL,
  app_version INTEGER NOT NULL DEFAULT 0,
  conversation_id TEXT,
  message_id TEXT,
  user_id TEXT,
  mode TEXT NOT NULL DEFAULT 'chat',
  status TEXT NOT NULL DEFAULT 'running',
  question TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT '',
  duration_ms INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_flow_runs_app ON flow_runs(app_id, created_at);
CREATE INDEX IF NOT EXISTS idx_flow_runs_conv ON flow_runs(conversation_id, status);

CREATE TABLE IF NOT EXISTS trigger_fires (
  node_key TEXT PRIMARY KEY,
  fired_minute TEXT NOT NULL
);
"""
