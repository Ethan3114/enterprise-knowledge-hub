/** 右侧「检查」面板：列出流程里的问题，点一条就跳到对应节点。 */

import { CheckCircleFilled, CloseCircleFilled, ExclamationCircleFilled } from '@ant-design/icons';
import { Empty, Spin, Typography } from 'antd';
import type { FlowGraph, FlowIssue } from './flowTypes';

interface Props {
  flow: FlowGraph;
  issues: FlowIssue[];
  checking: boolean;
  error: string | null;
  onFocus: (nodeId: string) => void;
}

export default function IssuePanel({ flow, issues, checking, error, onFocus }: Props) {
  const errors = issues.filter((item) => item.level === 'error');
  return (
    <aside className="flow-side" aria-label="流程检查">
      <div className="flow-side-head">
        <strong>流程检查</strong>
        {checking ? <Spin size="small" /> : null}
      </div>
      {error ? <Typography.Text type="danger">{error}</Typography.Text> : null}
      {!error && !checking && !issues.length ? (
        <div className="flow-ok" data-testid="flow-ok">
          <CheckCircleFilled /> 流程没有问题，可以发布了
        </div>
      ) : null}
      {errors.length ? <Typography.Text type="secondary" className="small-text">有 {errors.length} 处需要修改后才能发布</Typography.Text> : null}
      <div className="flow-issue-list">
        {issues.map((issue, index) => {
          const node = flow.nodes.find((item) => item.id === issue.nodeId);
          return (
            <button
              key={index}
              type="button"
              className="flow-issue"
              data-testid="flow-issue"
              disabled={!node}
              onClick={() => node && onFocus(node.id)}
            >
              {issue.level === 'error' ? <CloseCircleFilled className="flow-issue-error" /> : <ExclamationCircleFilled className="flow-issue-warn" />}
              <span>{issue.message}</span>
            </button>
          );
        })}
      </div>
      {!issues.length && !checking && error ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂时无法检查" /> : null}
      <Typography.Paragraph type="secondary" className="small-text flow-side-tip">
        小提示：点选一个节点，这里会换成它的设置；点画布空白处回到检查。
      </Typography.Paragraph>
    </aside>
  );
}
