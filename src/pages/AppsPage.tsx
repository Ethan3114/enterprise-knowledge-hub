import { useCallback, useEffect, useState } from 'react';
import { CopyOutlined, DeleteOutlined, EditOutlined, MoreOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Dropdown, Empty, Form, Input, Modal, Radio, Segmented, Select, Tabs, Tag, Tooltip, Typography } from 'antd';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, api } from '../api';
import {
  appStatusLabels,
  appTypeLabels,
  sceneOptions,
  shortTime,
  type AppDetail,
  type AppSummary,
  type AppTemplate,
} from '../appDomain';
import AppIcon from '../components/AppIcon';
import PageFrame from '../components/PageFrame';
import { canEditApp, canEditApps } from '../enterprise';
import { useAppState } from '../state/AppState';

type TypeFilter = 'all' | AppSummary['type'];

/** 应用列表页：卡片、类型 / 场景筛选、搜索、新建。 */
export default function AppsPage() {
  const { data } = useAppState();
  const { message: messageApi, modal } = App.useApp();
  const navigate = useNavigate();
  const canCreate = canEditApps(data.role);
  const [apps, setApps] = useState<AppSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [scene, setScene] = useState<string>();
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedKeyword(keyword.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (typeFilter !== 'all') {
      params.set('type', typeFilter);
    }
    if (scene) {
      params.set('scene', scene);
    }
    if (debouncedKeyword) {
      params.set('q', debouncedKeyword);
    }
    try {
      setApps(await api<AppSummary[]>(`/apps?${params.toString()}`));
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoaded(true);
    }
  }, [typeFilter, scene, debouncedKeyword]);

  useEffect(() => {
    void load();
  }, [load]);

  const duplicate = async (app: AppSummary) => {
    try {
      const copy = await api<AppDetail>(`/apps/${app.id}/duplicate`, { method: 'POST' });
      messageApi.success(`已复制为「${copy.name}」`);
      await load();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '复制失败');
    }
  };

  const remove = (app: AppSummary) => {
    modal.confirm({
      title: `删除应用「${app.name}」`,
      content: '应用的配置和它下面的对话记录都会被删除，不能恢复。',
      okText: '确认删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await api(`/apps/${app.id}`, { method: 'DELETE' });
          messageApi.success('已删除');
          await load();
        } catch (error) {
          messageApi.error(error instanceof ApiError ? error.message : '删除失败');
        }
      },
    });
  };

  return (
    <PageFrame
      title="应用"
      description={canCreate ? '搭建、调试并发布 AI 应用。发布后，有权限的人可以在工作台使用。' : '你有权限使用的 AI 应用。'}
      actions={
        canCreate ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
            新建应用
          </Button>
        ) : null
      }
    >
      <Card className="filter-card">
        <div className="app-filter-row">
          <Segmented<TypeFilter>
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'all', label: '全部' },
              { value: 'simple', label: '简易应用' },
              { value: 'chatflow', label: 'Chat Flow' },
              { value: 'agent', label: 'Agent' },
            ]}
          />
          <Select
            allowClear
            placeholder="全部场景"
            value={scene}
            onChange={setScene}
            options={sceneOptions}
            className="app-scene-select"
            aria-label="按场景筛选"
          />
          <Input.Search
            allowClear
            placeholder="搜索应用"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            className="app-search"
            aria-label="搜索应用"
          />
        </div>
      </Card>

      {failed ? <Alert showIcon type="error" title="暂时没有读到应用列表" className="page-alert" /> : null}
      {apps.length ? (
        <div className="knowledge-grid">
          {apps.map((app) => {
            const canEdit = canEditApp(data.user, app);
            return (
            <Card key={app.id} className="knowledge-card app-card">
              <div className="app-card-head">
                <AppIcon icon={app.icon} color={app.color} />
                <div className="app-card-title">
                  <Typography.Title level={4}>{app.name}</Typography.Title>
                  <div className="app-card-tags">
                    <Tag>{appTypeLabels[app.type]}</Tag>
                    <Tag color={app.status === 'published' ? 'success' : 'default'}>{appStatusLabels[app.status]}</Tag>
                    {app.liveVersion ? <Tag color="blue">v{app.liveVersion}</Tag> : null}
                    {canEdit && app.status === 'published' && app.hasUnpublishedChanges ? <Tag color="gold">有未发布修改</Tag> : null}
                  </div>
                </div>
                {canEdit ? (
                  <Dropdown
                    trigger={['click']}
                    menu={{
                      items: [
                        {
                          key: 'delete',
                          icon: <DeleteOutlined />,
                          label: app.builtin ? '内置应用不能删除' : '删除',
                          danger: true,
                          disabled: app.builtin,
                          onClick: () => remove(app),
                        },
                      ],
                    }}
                  >
                    <Button type="text" icon={<MoreOutlined />} aria-label={`${app.name}的更多操作`} />
                  </Dropdown>
                ) : null}
              </div>
              <Typography.Paragraph type="secondary" className="app-card-desc" ellipsis={{ rows: 2 }}>
                {app.description || '还没有简介'}
              </Typography.Paragraph>
              <div className="knowledge-meta">
                {app.sceneLabel} · {app.knowledgeBaseCount ? `${app.knowledgeBaseCount} 个知识库` : '未绑定知识库'} · {shortTime(app.updatedAt)}
              </div>
              <div className="knowledge-card-actions">
                <div className="app-card-buttons">
                  {canEdit ? (
                    <Link to={`/apps/${app.id}/edit`}>
                      <Button icon={<EditOutlined />}>编排</Button>
                    </Link>
                  ) : null}
                  <Link to={`/apps/${app.id}`}>
                    <Button type={canEdit ? 'default' : 'primary'}>{canEdit ? '试用' : '使用'}</Button>
                  </Link>
                </div>
                {canCreate ? (
                  <Tooltip title="复制应用">
                    <Button type="text" icon={<CopyOutlined />} aria-label={`复制${app.name}`} onClick={() => void duplicate(app)} />
                  </Tooltip>
                ) : null}
              </div>
            </Card>
            );
          })}
        </div>
      ) : loaded ? (
        <Card className="empty-card">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={typeFilter !== 'all' || scene || debouncedKeyword ? '没有符合条件的应用' : '还没有应用'}
          />
        </Card>
      ) : (
        <Card className="empty-card">
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="正在读取应用" />
        </Card>
      )}

      {creating ? (
        <NewAppModal
          onClose={() => setCreating(false)}
          onCreated={(app) => {
            setCreating(false);
            navigate(`/apps/${app.id}/edit`);
          }}
        />
      ) : null}
    </PageFrame>
  );
}

/** 新建应用弹窗：从业务模板开始，或者建一个空白应用。 */
function NewAppModal({ onClose, onCreated }: { onClose: () => void; onCreated: (app: AppDetail) => void }) {
  const { message: messageApi } = App.useApp();
  const [templates, setTemplates] = useState<AppTemplate[]>([]);
  const [busy, setBusy] = useState(false);
  const [form] = Form.useForm<{ name: string; scene: string }>();
  const [blankType, setBlankType] = useState<'simple' | 'chatflow' | 'agent'>('simple');

  useEffect(() => {
    void api<AppTemplate[]>('/app-templates')
      .then(setTemplates)
      .catch(() => setTemplates([]));
  }, []);

  const createFromTemplate = async (template: AppTemplate) => {
    setBusy(true);
    try {
      const created = await api<AppDetail>(`/apps/from-template/${template.key}`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      onCreated(created);
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '创建失败');
      setBusy(false);
    }
  };

  const createBlank = async () => {
    const values = await form.validateFields();
    setBusy(true);
    try {
      const created = await api<AppDetail>('/apps', {
        method: 'POST',
        body: JSON.stringify({ name: values.name, scene: values.scene, type: blankType }),
      });
      onCreated(created);
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '创建失败');
      setBusy(false);
    }
  };

  return (
    <Modal open title="新建应用" footer={null} width={760} onCancel={onClose} destroyOnHidden>
      <Tabs
        items={[
          {
            key: 'template',
            label: '从业务模板',
            children: (
              <div className="app-template-grid">
                {templates.map((template) => (
                  <button
                    key={template.key}
                    type="button"
                    className="app-template-card"
                    disabled={busy}
                    onClick={() => void createFromTemplate(template)}
                  >
                    <AppIcon icon={template.icon} color={template.color} size={38} />
                    <span className="app-template-text">
                      <strong>
                        {template.name}
                        {template.type === 'agent' ? <Tag color="purple" className="app-template-tag">Agent</Tag> : null}
                        {template.type === 'chatflow' ? <Tag color="geekblue" className="app-template-tag">Chat Flow</Tag> : null}
                      </strong>
                      <small>{template.flow}</small>
                    </span>
                  </button>
                ))}
              </div>
            ),
          },
          {
            key: 'blank',
            label: '空白应用',
            children: (
              <Form form={form} layout="vertical" initialValues={{ scene: 'office' }}>
                <Form.Item label="应用类型">
                  <Radio.Group value={blankType} onChange={(event) => setBlankType(event.target.value)}>
                    <Radio.Button value="simple">简易应用</Radio.Button>
                    <Radio.Button value="chatflow">Chat Flow</Radio.Button>
                    <Radio.Button value="agent">Agent</Radio.Button>
                  </Radio.Group>
                  <div className="app-type-hint">
                    {blankType === 'agent'
                      ? 'Agent：AI 自己决定调用哪些工具（查订单、建工单……），需要时还能转人工。'
                      : blankType === 'chatflow'
                        ? 'Chat Flow：像画流程图一样，把检索、AI 对话、条件判断、让用户确认等步骤连起来。'
                        : '简易应用：提示词 + 知识库 + 表单，几分钟配置完成。'}
                  </div>
                </Form.Item>
                <Form.Item
                  name="name"
                  label="应用名称"
                  rules={[{ required: true, message: '请填写应用名称' }, { max: 40, message: '不要超过 40 个字' }]}
                >
                  <Input placeholder="例如：员工手册问答" maxLength={40} />
                </Form.Item>
                <Form.Item name="scene" label="业务场景">
                  <Select options={sceneOptions} />
                </Form.Item>
                <Button type="primary" loading={busy} onClick={() => void createBlank()}>
                  创建并开始编排
                </Button>
              </Form>
            ),
          },
          { key: 'ai', label: 'AI 帮我搭建（下个阶段）', disabled: true },
        ]}
      />
    </Modal>
  );
}
