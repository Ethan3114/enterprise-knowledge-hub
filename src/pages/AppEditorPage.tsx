import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftOutlined, CloudUploadOutlined, PauseCircleOutlined, SaveOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Empty, Input, Select, Space, Tag, Typography } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError, api } from '../api';
import { appStatusLabels, sceneOptions, shortTime, type AppDetail, type AppDraft } from '../appDomain';
import AppIcon from '../components/AppIcon';
import DebugPreview from '../components/editor/DebugPreview';
import { ExperienceSection, SecuritySection } from '../components/editor/ExperienceSecuritySection';
import FieldsSection from '../components/editor/FieldsSection';
import { KnowledgeSection, ModelSection } from '../components/editor/ModelKnowledgeSection';
import PromptSection from '../components/editor/PromptSection';
import PageFrame from '../components/PageFrame';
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

/** 简易应用的编排页：左边改配置，右边实时调试；保存的是「草稿」，点「上线」后使用者才看得到。 */
export default function AppEditorPage() {
  const { appId = '' } = useParams();
  const { data } = useAppState();
  const { message: messageApi } = App.useApp();
  const navigate = useNavigate();
  const [app, setApp] = useState<AppDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<AppDraft | null>(null);
  const [meta, setMeta] = useState({ name: '', description: '', scene: 'office', icon: 'robot', color: '#5e5ce6' });
  const [saving, setSaving] = useState(false);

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
  const save = async (status?: 'draft' | 'published'): Promise<AppDetail | null> => {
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
        body: JSON.stringify({ ...meta, name: meta.name.trim(), ...(status ? { status } : {}) }),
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

  const handleStatus = async () => {
    if (!app) {
      return;
    }
    const target = app.status === 'published' ? 'draft' : 'published';
    if (await save(target)) {
      messageApi.success(target === 'published' ? '已上线，使用者现在可以使用它了' : '已下线，使用者看不到它了');
    }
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

  return (
    <PageFrame
      title="编排应用"
      description="左边调配置，右边马上试。试好了点「上线」，使用者才能用到。"
      actions={
        <>
          <Button icon={<ArrowLeftOutlined />} onClick={goBack}>返回应用</Button>
          <Button icon={<SaveOutlined />} loading={saving} disabled={!dirty} onClick={() => void handleSave()}>
            保存
          </Button>
          <Button
            type="primary"
            icon={app.status === 'published' ? <PauseCircleOutlined /> : <CloudUploadOutlined />}
            loading={saving}
            onClick={() => void handleStatus()}
          >
            {app.status === 'published' ? '下线' : '上线'}
          </Button>
        </>
      }
    >
      <div className="editor-status">
        <AppIcon icon={meta.icon} color={meta.color} size={36} />
        <Typography.Text strong>{meta.name || '未命名应用'}</Typography.Text>
        <Tag color={app.status === 'published' ? 'success' : 'default'}>{appStatusLabels[app.status]}</Tag>
        {dirty ? <Tag color="warning">有未保存的修改</Tag> : <Typography.Text type="secondary" className="small-text">已保存{app.draftSavedAt ? ` · ${shortTime(app.draftSavedAt)}` : ''}</Typography.Text>}
      </div>
      {data.models.every((model) => model.capability !== 'llm') ? (
        <Alert showIcon type="warning" title="还没有配置对话模型，调试前请先到「模型」页添加。" className="page-alert" />
      ) : null}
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
          <FieldsSection draft={draft} onChange={setDraft} />
          <ModelSection draft={draft} onChange={setDraft} models={data.models} />
          <KnowledgeSection draft={draft} onChange={setDraft} knowledgeBases={data.knowledgeBases} />
          <ExperienceSection draft={draft} onChange={setDraft} />
          <SecuritySection draft={draft} onChange={setDraft} />
        </div>
        <div className="editor-right">
          <DebugPreview appId={app.id} draft={draft} />
        </div>
      </div>
    </PageFrame>
  );
}
