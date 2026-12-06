import { Modal } from 'antd';
import { api } from '../../api';
import type { Tool, ToolTestResult } from '../../toolsDomain';
import ToolTestPanel from './ToolTestPanel';

/** 工具卡片上的「测试」：对已保存的工具真实调用一次。 */
export default function ToolTestModal({ tool, onClose }: { tool: Tool; onClose: () => void }) {
  return (
    <Modal open title={`测试：${tool.name}`} footer={null} width={560} onCancel={onClose} destroyOnHidden>
      <ToolTestPanel
        params={tool.parameters}
        warn={tool.sideEffect}
        run={(args) =>
          api<ToolTestResult>(`/tools/${tool.id}/test`, { method: 'POST', body: JSON.stringify({ args }) })
        }
      />
    </Modal>
  );
}
