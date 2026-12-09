import { useCallback, useEffect, useState } from 'react';
import { ImportOutlined, KeyOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, App, Button, Empty, Modal, Space } from 'antd';
import { ApiError, api } from '../api';
import HttpToolModal from '../components/tools/HttpToolModal';
import OpenApiImportModal from '../components/tools/OpenApiImportModal';
import PageFrame from '../components/PageFrame';
import SecretsPanel from '../components/tools/SecretsPanel';
import ToolCard from '../components/tools/ToolCard';
import ToolTestModal from '../components/tools/ToolTestModal';
import type { OpenApiDraft, Secret, Tool } from '../toolsDomain';
import { useAppState } from '../state/AppState';

/** 工具页：工具库（内置工具 + 自己配的 HTTP 工具）。密钥库从标题右侧进去，和新建工具时的「管理密钥」是同一处。 */
export default function ToolsPage() {
  const { data } = useAppState();
  const { message: messageApi, modal } = App.useApp();
  const [tools, setTools] = useState<Tool[]>([]);
  const [secrets, setSecrets] = useState<Secret[]>([]);
  const [allowHosts, setAllowHosts] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<{ tool: Tool | null; draft: OpenApiDraft | null } | null>(null);
  const [importing, setImporting] = useState(false);
  const [testing, setTesting] = useState<Tool | null>(null);
  const [vaultOpen, setVaultOpen] = useState(false);

  const isAdmin = data.role === 'admin';
  const userId = data.user?.id;

  const load = useCallback(async () => {
    try {
      const [toolList, secretList, settings] = await Promise.all([
        api<Tool[]>('/tools'),
        api<Secret[]>('/secrets'),
        api<{ allowHosts: string[] }>('/tools/settings'),
      ]);
      setTools(toolList);
      setSecrets(secretList);
      setAllowHosts(settings.allowHosts);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** 标题上的「密钥库」和新建工具里的「管理密钥」打开同一张表，打开时重新读一遍。 */
  const openVault = () => {
    setVaultOpen(true);
    void load();
  };

  /** 改和删：创建人和管理员；内置工具的启停：只有管理员 */
  const canEdit = (tool: Tool) => isAdmin || tool.ownerId === userId;
  const canToggle = (tool: Tool) => (tool.builtin ? isAdmin : canEdit(tool));

  const toggle = async (tool: Tool, enabled: boolean) => {
    try {
      await api(`/tools/${tool.id}/enabled`, { method: 'PATCH', body: JSON.stringify({ enabled }) });
      await load();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '操作失败');
    }
  };

  const remove = (tool: Tool) => {
    modal.confirm({
      title: `删除工具「${tool.name}」？`,
      content: tool.usedByAppNames.length
        ? `它正被这些应用使用：${tool.usedByAppNames.join('、')}，需要先从应用里移除。`
        : '删除后无法恢复。',
      okText: '确认删除',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await api(`/tools/${tool.id}`, { method: 'DELETE' });
          messageApi.success('已删除');
          await load();
        } catch (error) {
          messageApi.error(error instanceof ApiError ? error.message : '删除失败');
        }
      },
    });
  };

  const builtin = tools.filter((tool) => tool.kind === 'system');
  const custom = tools.filter((tool) => tool.kind === 'http');

  const grid = (list: Tool[], emptyText: string) =>
    list.length ? (
      <div className="tool-grid">
        {list.map((tool) => (
          <ToolCard
            key={tool.id}
            tool={tool}
            canEdit={canEdit(tool)}
            canToggle={canToggle(tool)}
            onTest={setTesting}
            onEdit={(item) => setEditing({ tool: item, draft: null })}
            onDelete={remove}
            onToggle={(item, enabled) => void toggle(item, enabled)}
          />
        ))}
      </div>
    ) : (
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />
    );

  return (
    <PageFrame
      title="工具"
      description="工具是 AI 能「动手」做的事：查订单、建工单、调用你们自己的接口。Agent 应用从这里挑工具用。"
      actions={
        <Space wrap>
          <Button icon={<ImportOutlined />} onClick={() => setImporting(true)}>从 OpenAPI 导入</Button>
          <Button icon={<KeyOutlined />} onClick={openVault}>密钥库</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing({ tool: null, draft: null })}>
            新建 HTTP 工具
          </Button>
        </Space>
      }
    >
      {failed ? <Alert showIcon type="error" title="暂时没有读到工具列表" className="page-alert" /> : null}
      <h3 className="tool-section-title">我的 HTTP 工具</h3>
      {grid(custom, '还没有自己配置的工具，点右上角「新建 HTTP 工具」试试')}
      <h3 className="tool-section-title">内置工具</h3>
      {grid(builtin, '没有内置工具')}
      {editing ? (
        <HttpToolModal
          tool={editing.tool}
          draft={editing.draft}
          secrets={secrets}
          allowHosts={allowHosts}
          onManageSecrets={openVault}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      ) : null}
      {importing ? (
        <OpenApiImportModal
          onClose={() => setImporting(false)}
          onPick={(draft) => {
            setImporting(false);
            setEditing({ tool: null, draft });
          }}
        />
      ) : null}
      {testing ? <ToolTestModal tool={testing} onClose={() => setTesting(null)} /> : null}
      <Modal
        open={vaultOpen}
        title="密钥库"
        footer={null}
        width={880}
        onCancel={() => setVaultOpen(false)}
        destroyOnHidden
      >
        <SecretsPanel secrets={secrets} canManage={isAdmin} onChanged={() => void load()} />
      </Modal>
    </PageFrame>
  );
}
