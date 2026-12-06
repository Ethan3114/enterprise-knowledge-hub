import { ApiOutlined, DeleteOutlined, EditOutlined, ExperimentOutlined, FunctionOutlined } from '@ant-design/icons';
import { Button, Card, Switch, Tag, Tooltip, Typography } from 'antd';
import type { Tool } from '../../toolsDomain';

interface ToolCardProps {
  tool: Tool;
  /** 当前登录的人能不能改它 / 停用它 / 删除它 */
  canEdit: boolean;
  canToggle: boolean;
  onTest: (tool: Tool) => void;
  onEdit: (tool: Tool) => void;
  onDelete: (tool: Tool) => void;
  onToggle: (tool: Tool, enabled: boolean) => void;
}

/** 工具库里的一张工具卡：名字、说明、标签、近 7 天调用情况和操作按钮。 */
export default function ToolCard({ tool, canEdit, canToggle, onTest, onEdit, onDelete, onToggle }: ToolCardProps) {
  const rate = tool.stats.successRate === null ? '暂无调用' : `成功率 ${Math.round(tool.stats.successRate * 100)}%`;
  return (
    <Card className={tool.enabled ? 'tool-card' : 'tool-card tool-card-off'} aria-label={`工具 ${tool.name}`}>
      <div className="tool-card-head">
        <span className="tool-card-icon" aria-hidden>
          {tool.kind === 'system' ? <FunctionOutlined /> : <ApiOutlined />}
        </span>
        <div className="tool-card-title">
          <Typography.Text strong>{tool.name}</Typography.Text>
          <div className="tool-card-tags">
            <Tag color={tool.kind === 'system' ? 'purple' : 'blue'}>{tool.kind === 'system' ? '内置' : 'HTTP'}</Tag>
            {tool.sideEffect ? (
              <Tooltip title="会改动数据，建议在 Agent 里设为「需确认」">
                <Tag color="orange">会改动数据</Tag>
              </Tooltip>
            ) : (
              <Tag>只读</Tag>
            )}
            {!tool.enabled ? <Tag>已停用</Tag> : null}
          </div>
        </div>
        <Tooltip title={canToggle ? (tool.enabled ? '停用后 Agent 不能再调用' : '启用') : '没有权限'}>
          <Switch
            size="small"
            checked={tool.enabled}
            disabled={!canToggle}
            aria-label={`启用 ${tool.name}`}
            onChange={(checked) => onToggle(tool, checked)}
          />
        </Tooltip>
      </div>
      <Typography.Paragraph type="secondary" className="tool-card-desc" ellipsis={{ rows: 2 }}>
        {tool.description}
      </Typography.Paragraph>
      <div className="tool-card-meta">
        <span>调用名 <code>{tool.key}</code></span>
        <span>近 7 天 {tool.stats.calls7d} 次 · {rate}</span>
        <span>{tool.stats.usedByApps ? `${tool.stats.usedByApps} 个应用在用` : '还没有应用在用'}</span>
      </div>
      <div className="tool-card-actions">
        <Button size="small" icon={<ExperimentOutlined />} onClick={() => onTest(tool)} disabled={!tool.enabled}>
          测试
        </Button>
        {tool.kind === 'http' && canEdit ? (
          <>
            <Button size="small" icon={<EditOutlined />} onClick={() => onEdit(tool)}>编辑</Button>
            <Button size="small" danger icon={<DeleteOutlined />} onClick={() => onDelete(tool)}>删除</Button>
          </>
        ) : null}
      </div>
    </Card>
  );
}
