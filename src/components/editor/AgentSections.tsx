import { useState } from 'react';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Card, Checkbox, Empty, InputNumber, Modal, Switch, Tag, Typography } from 'antd';
import type { AppDraft } from '../../appDomain';
import type { Tool } from '../../toolsDomain';

interface SectionProps {
  draft: AppDraft;
  onChange: (next: AppDraft) => void;
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="editor-row">
      <div className="editor-row-label">
        <Typography.Text strong>{label}</Typography.Text>
        {hint ? <Typography.Text type="secondary" className="small-text">{hint}</Typography.Text> : null}
      </div>
      <div className="editor-row-control">{children}</div>
    </div>
  );
}

/** 弹窗：从工具库里勾选要加给这个 Agent 的工具（已经加过的、已停用的不能选）。 */
function AddToolModal({ tools, added, onCancel, onAdd }: { tools: Tool[]; added: string[]; onCancel: () => void; onAdd: (picked: Tool[]) => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const available = tools.filter((tool) => !added.includes(tool.id));
  return (
    <Modal
      open
      title="添加工具"
      okText="添加"
      cancelText="取消"
      okButtonProps={{ disabled: !picked.length }}
      onOk={() => onAdd(available.filter((tool) => picked.includes(tool.id)))}
      onCancel={onCancel}
      mask={{ closable: false }}
      destroyOnHidden
    >
      {available.length ? (
        <div className="tool-pick-list">
          {available.map((tool) => (
            <label key={tool.id} className={tool.enabled ? 'tool-pick-item' : 'tool-pick-item tool-pick-off'}>
              <Checkbox
                disabled={!tool.enabled}
                checked={picked.includes(tool.id)}
                aria-label={`选择工具 ${tool.name}`}
                onChange={(event) =>
                  setPicked((current) => (event.target.checked ? [...current, tool.id] : current.filter((id) => id !== tool.id)))
                }
              />
              <span className="tool-pick-text">
                <strong>{tool.name}</strong>
                <small>{tool.description}</small>
              </span>
              {tool.sideEffect ? <Tag color="orange">会改动数据</Tag> : <Tag>只读</Tag>}
              {!tool.enabled ? <Tag>已停用</Tag> : null}
            </label>
          ))}
        </div>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="工具库里的工具都已经加过了。可以到「工具」页新建更多。" />
      )}
    </Modal>
  );
}

/** 「工具」卡片：Agent 能调用哪些工具、哪些要用户确认、能不能转人工。 */
export function AgentToolsSection({ draft, onChange, tools }: SectionProps & { tools: Tool[] }) {
  const [adding, setAdding] = useState(false);
  const agent = draft.agent;
  const patch = (changes: Partial<typeof agent>) => onChange({ ...draft, agent: { ...agent, ...changes } });
  const byId = new Map(tools.map((tool) => [tool.id, tool]));

  return (
    <Card
      title="工具"
      className="editor-card"
      extra={<Button size="small" icon={<PlusOutlined />} onClick={() => setAdding(true)}>添加工具</Button>}
    >
      {agent.tools.length ? (
        <div className="agent-tool-list">
          {agent.tools.map((ref) => {
            const tool = byId.get(ref.toolId);
            return (
              <div key={ref.toolId} className="agent-tool-row">
                <div className="agent-tool-info">
                  <Typography.Text strong>{tool?.name ?? '（工具已被删除）'}</Typography.Text>
                  <div className="agent-tool-tags">
                    {tool ? <Tag color={tool.kind === 'system' ? 'purple' : 'blue'}>{tool.kind === 'system' ? '内置' : 'HTTP'}</Tag> : null}
                    {tool?.sideEffect ? <Tag color="orange">会改动数据</Tag> : null}
                    {tool && !tool.enabled ? <Tag color="error">已停用</Tag> : null}
                  </div>
                  <Typography.Text type="secondary" className="small-text">{tool?.description ?? '请移除后重新添加'}</Typography.Text>
                </div>
                <label className="agent-tool-confirm">
                  <Switch
                    size="small"
                    checked={ref.confirm}
                    aria-label={`调用前需确认 ${tool?.name ?? ref.toolId}`}
                    onChange={(confirm) => patch({ tools: agent.tools.map((item) => (item.toolId === ref.toolId ? { ...item, confirm } : item)) })}
                  />
                  <span>调用前需确认</span>
                </label>
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`移除工具 ${tool?.name ?? ref.toolId}`}
                  onClick={() => patch({ tools: agent.tools.filter((item) => item.toolId !== ref.toolId) })}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有工具。点右上角「添加工具」，AI 才能动手做事。" />
      )}
      <Row label="允许转人工" hint="AI 解决不了时，可以主动把对话交给人工客服">
        <Switch checked={agent.handoff} aria-label="允许转人工" onChange={(handoff) => patch({ handoff })} />
      </Row>
      {adding ? (
        <AddToolModal
          tools={tools}
          added={agent.tools.map((item) => item.toolId)}
          onCancel={() => setAdding(false)}
          onAdd={(picked) => {
            // 会改动数据的工具默认要确认，只读的默认直接调用
            patch({ tools: [...agent.tools, ...picked.map((tool) => ({ toolId: tool.id, confirm: tool.sideEffect }))] });
            setAdding(false);
          }}
        />
      ) : null}
    </Card>
  );
}

/** 「执行与记忆」卡片：最多调用几次工具、带入几轮历史对话。 */
export function AgentRunSection({ draft, onChange }: SectionProps) {
  const agent = draft.agent;
  const patch = (changes: Partial<typeof agent>) => onChange({ ...draft, agent: { ...agent, ...changes } });
  return (
    <Card title="执行与记忆" className="editor-card">
      <Row label="最多调用工具次数" hint="防止 AI 反复调用停不下来；用完后会直接给出回答">
        <InputNumber min={1} max={20} value={agent.maxSteps} aria-label="最大步数" onChange={(value) => patch({ maxSteps: value ?? 6 })} />
      </Row>
      <Row label="记住最近几轮对话" hint="0 表示每次都当成新对话">
        <InputNumber min={0} max={20} value={agent.historyTurns} aria-label="带入历史轮数" onChange={(value) => patch({ historyTurns: value ?? 6 })} />
      </Row>
    </Card>
  );
}
