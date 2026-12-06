import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftOutlined, CloudUploadOutlined, PauseCircleOutlined, SaveOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Empty, Input, Select, Space, Tabs, Tag, Typography } from 'antd';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ApiError, api } from '../api';
import { appStatusLabels, sceneOptions, shortTime, type AppDetail, type AppDraft } from '../appDomain';
import AppIcon from '../components/AppIcon';
import DebugPreview from '../components/editor/DebugPreview';
import { AgentRunSection, AgentToolsSection } from '../components/editor/AgentSections';
import { ExperienceSection, SecuritySection } from '../components/editor/ExperienceSecuritySection';
import FieldsSection from '../components/editor/FieldsSection';
import { KnowledgeSection, ModelSection } from '../components/editor/ModelKnowledgeSection';
import PromptSection from '../components/editor/PromptSection';
import AppLogsPanel from '../components/editor/AppLogsPanel';
import ChannelsPanel from '../components/editor/ChannelsPanel';
import EvalPanel from '../components/editor/EvalPanel';
import PublishModal from '../components/editor/PublishModal';
import VersionsPanel from '../components/editor/VersionsPanel';
import VisibilitySection from '../components/editor/VisibilitySection';
import PageFrame from '../components/PageFrame';
import type { Tool } from '../toolsDomain';
import { useAppState } from '../state/AppState';

const iconOptions = [
  { value: 'article', label: '文章' },
  { value: 'report', label: '周报' },
  { value: 'qa', label: '问答' },
  { value: 'copy', label: '文案' },
  { value: 'minutes', label: '纪要' },
  { value: 'robot', label: '机器人' },
];

const colorOptions = ['#5e5ce6', '#007aff', '#34c759', '#ff9500', '#ff3b30', '#af52de'];

/** 简易应用和 Agent 的编排页：左边改配置，右边实时调试；保存的是「草稿」，点「上线」后使用者才看得到。 */
export default function AppEditorPage() {
  const { appId = '' } = useParams();
  const { data } = useAppState();
  const { message: messageApi, modal } = App.useApp();
  const navigate = useNavigate();
  const [app, setApp] = useState<AppDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<AppDraft | null>(null);
  const [meta, setMeta] = useState({ name: '', description: '', scene: 'office', icon: 'robot', color: '#5e5ce6' });
  const [tools, setTools] = useState<Tool[]>([]);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [versionRefresh, setVersionRefresh] = useState(0);
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') ?? 'compose');
  const [evalRunId, setEvalRunId] = useState<string | null>(null);
  const clearEvalRun = useCallback(() => setEvalRunId(null), []);

  useEffect(() => {
    let active = true;
    void api<AppDetail>(`/apps/${appId}`)
      .then((result) => {
        if (!active) {
          return;
        }
        setApp(result);
        setDraft(result.draft);
        setMeta({ name: result.name, description: result.description, scene: result.scene, icon: result.icon, color: result.color });
        if (result.type === 'agent') {
          void api<Tool[]>('/tools').then((list) => active && setTools(list)).catch(() => undefined);
        }
      })
      .catch((reason) => {
        if (active) {
          setError(reason instanceof ApiError ? reason.message : '这个应用不存在。');
        }
      });
    return () => {
      active = false;
    };
  }, [appId]);

  const dirty = useMemo(() => {
    if (!app || !draft) {
      return false;
    }
    return (
      JSON.stringify(draft) !== JSON.stringify(app.draft) ||
      meta.name !== app.name ||
      meta.description !== app.description ||
      meta.scene !== app.scene ||
      meta.icon !== app.icon ||
      meta.color !== app.color
    );
  }, [app, draft, meta]);

  useEffect(() => {
    if (!dirty) {
      return undefined;
    }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  /** 保存：先存配置（草稿），再存名称、图标这些基本信息。成功返回最新的应用。 */
  const save = async (): Promise<AppDetail | null> => {
    if (!app || !draft) {
      return null;
    }
    if (!meta.name.trim()) {
      messageApi.error('请填写应用名称');
      return null;
    }
    setSaving(true);
    try {
      await api(`/apps/${app.id}/draft`, { method: 'PUT', body: JSON.stringify(draft) });
      const updated = await api<AppDetail>(`/apps/${app.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...meta, name: meta.name.trim() }),
      });
      setApp(updated);
      setDraft(updated.draft);
      return updated;
    } catch (reason) {
      messageApi.error(reason instanceof ApiError ? reason.message : '保存失败');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (await save()) {
      messageApi.success('已保存');
    }
  };

  /** 点「发布」：有没保存的修改先存下来（发布前的评测检查按已保存的草稿算），再打开发布弹窗。 */
  const openPublish = async () => {
    if (dirty && !(await save())) {
      return;
    }
    setPublishing(true);
  };

  /** 确认发布：把草稿定格成一个新版本。force 是评测没达标时管理员坚持发布。 */
  const handlePublish = async (note: string, force: boolean) => {
    if (!app) {
      return;
    }
    setSaving(true);
    try {
      const result = await api<{ version: { versionNo: number }; app: AppDetail }>(`/apps/${app.id}/publish`, {
        method: 'POST',
        body: JSON.stringify({ note, force }),
      });
      setApp(result.app);
      setVersionRefresh((value) => value + 1);
      setPublishing(false);
      messageApi.success(`已发布 v${result.version.versionNo}，使用者现在用的就是它`);
    } catch (reason) {
      messageApi.error(reason instanceof ApiError ? reason.message : '发布失败');
    } finally {
      setSaving(false);
    }
  };

  /** 去评测标签看报告：版本页的「查看评测」和发布弹窗的「查看评测」都走这里。 */
  const viewEval = (runId: string | null) => {
    setPublishing(false);
    setActiveTab('eval');
    setEvalRunId(runId);
  };

  const handleUnpublish = () => {
    modal.confirm({
      title: '下线这个应用？',
      content: '下线后使用者在工作台看不到它。版本记录会保留，之后可以重新发布。',
      okText: '确认下线',
      cancelText: '取消',
      onOk: async () => {
        try {
          const updated = await api<AppDetail>(`/apps/${appId}/unpublish`, { method: 'POST' });
          setApp(updated);
          setVersionRefresh((value) => value + 1);
          messageApi.success('已下线，使用者看不到它了');
        } catch (reason) {
          messageApi.error(reason instanceof ApiError ? reason.message : '下线失败');
        }
      },
    });
  };

  const goBack = () => {
    if (dirty && !window.confirm('有修改还没保存，确定离开吗？')) {
      return;
    }
    navigate('/apps');
  };

  if (error) {
    return (
      <PageFrame title="编排应用" description={error}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/apps')}>返回应用</Button>
      </PageFrame>
    );
  }

  if (!app || !draft) {
    return (
      <PageFrame title="编排应用" description="正在读取应用配置。">
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="正在读取" />
      </PageFrame>
    );
  }

  const isAgent = app.type === 'agent';

  return (
    <PageFrame
      title={isAgent ? '编排 Agent' : '编排应用'}
      description={
        isAgent
          ? '给 AI 配好角色、工具和转人工规则，右边马上试。试好了点「发布」，使用者才能用到。'
          : '左边调配置，右边马上试。试好了点「发布」，使用者才能用到。'
      }
      actions={
        <>
          <Button icon={<ArrowLeftOutlined />} onClick={goBack}>返回应用</Button>
          <Button icon={<SaveOutlined />} loading={saving} disabled={!dirty} onClick={() => void handleSave()}>
            保存
          </Button>
          {app.status === 'published' ? (
            <Button icon={<PauseCircleOutlined />} onClick={handleUnpublish}>
              下线
            </Button>
          ) : null}
          <Button type="primary" icon={<CloudUploadOutlined />} loading={saving} onClick={() => void openPublish()}>
            发布
          </Button>
        </>
      }
    >
      <div className="editor-status">
        <AppIcon icon={meta.icon} color={meta.color} size={36} />
        <Typography.Text strong>{meta.name || '未命名应用'}</Typography.Text>
        <Tag color={app.status === 'published' ? 'success' : 'default'}>{appStatusLabels[app.status]}</Tag>
        {app.liveVersion ? <Tag color="blue">线上 v{app.liveVersion}</Tag> : null}
        {app.status === 'published' && app.hasUnpublishedChanges ? <Tag color="gold">草稿有未发布的修改</Tag> : null}
        {dirty ? <Tag color="warning">有未保存的修改</Tag> : <Typography.Text type="secondary" className="small-text">已保存{app.draftSavedAt ? ` · ${shortTime(app.draftSavedAt)}` : ''}</Typography.Text>}
      </div>
      {data.models.every((model) => model.capability !== 'llm') ? (
        <Alert showIcon type="warning" title="还没有配置对话模型，调试前请先到「模型」页添加。" className="page-alert" />
      ) : null}
      <Tabs
        className="editor-tabs"
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'compose',
            label: '编排',
            children: (
          <div className="editor-layout">
            <div className="editor-left">
              <Card title="基本信息" className="editor-card">
                <Space orientation="vertical" size={12} className="full-width">
                  <Input
                    value={meta.name}
                    maxLength={40}
                    placeholder="应用名称"
                    aria-label="应用名称"
                    onChange={(event) => setMeta({ ...meta, name: event.target.value })}
                  />
                  <Input.TextArea
                    value={meta.description}
                    maxLength={200}
                    autoSize={{ minRows: 2, maxRows: 4 }}
                    placeholder="简介：一句话说明这个应用能做什么"
                    aria-label="应用简介"
                    onChange={(event) => setMeta({ ...meta, description: event.target.value })}
                  />
                  <div className="editor-meta-row">
                    <Select value={meta.scene} options={sceneOptions} onChange={(scene) => setMeta({ ...meta, scene })} aria-label="业务场景" />
                    <Select value={meta.icon} options={iconOptions} onChange={(icon) => setMeta({ ...meta, icon })} aria-label="图标" />
                    <div className="editor-colors" role="radiogroup" aria-label="颜色">
                      {colorOptions.map((color) => (
                        <button
                          key={color}
                          type="button"
                          role="radio"
                          aria-checked={meta.color === color}
                          aria-label={`颜色 ${color}`}
                          className={meta.color === color ? 'editor-color editor-color-active' : 'editor-color'}
                          style={{ background: color }}
                          onClick={() => setMeta({ ...meta, color })}
                        />
                      ))}
                    </div>
                  </div>
                </Space>
              </Card>
              <PromptSection draft={draft} onChange={setDraft} />
              {isAgent ? null : <FieldsSection draft={draft} onChange={setDraft} />}
              <ModelSection draft={draft} onChange={setDraft} models={data.models} />
              {isAgent ? <AgentToolsSection draft={draft} onChange={setDraft} tools={tools} /> : null}
              <KnowledgeSection draft={draft} onChange={setDraft} knowledgeBases={data.knowledgeBases} allowHandoff={isAgent} />
              {isAgent ? <AgentRunSection draft={draft} onChange={setDraft} /> : null}
              <ExperienceSection draft={draft} onChange={setDraft} isAgent={isAgent} />
              <SecuritySection draft={draft} onChange={setDraft} />
              <VisibilitySection appId={app.id} />
            </div>
            <div className="editor-right">
              <DebugPreview appId={app.id} draft={draft} isAgent={isAgent} />
            </div>
          </div>
            ),
          },
          {
            key: 'versions',
            label: `版本${app.latestVersion ? ` ${app.latestVersion}` : ''}`,
            children: <VersionsPanel app={app} refreshKey={versionRefresh} onAppChanged={setApp} onViewEval={viewEval} />,
          },
          {
            key: 'eval',
            label: '评测',
            children: <EvalPanel app={app} openRunId={evalRunId} onOpenRunHandled={clearEvalRun} />,
          },
          { key: 'channels', label: '发布渠道', children: <ChannelsPanel app={app} /> },
          { key: 'logs', label: '对话日志', children: <AppLogsPanel appId={app.id} /> },
        ]}
      />
      <PublishModal
        open={publishing}
        app={app}
        saving={saving}
        onCancel={() => setPublishing(false)}
        onPublish={(note, force) => void handlePublish(note, force)}
        onViewEval={viewEval}
      />
    </PageFrame>
  );
}
