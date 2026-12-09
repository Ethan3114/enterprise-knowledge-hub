import { useCallback, useEffect, useMemo, useState } from 'react';
import { SearchOutlined, StarFilled, StarOutlined } from '@ant-design/icons';
import { Alert, App, Button, Empty, Input, Segmented, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { ApiError, api } from '../api';
import { shortTime } from '../appDomain';
import AppIcon from '../components/AppIcon';
import PageFrame from '../components/PageFrame';
import { type Workbench, type WorkbenchApp } from '../enterprise';
import { useAppState } from '../state/AppState';

/** 工作台：业务人员的首页。只列出「已发布、并且对我开放」的应用，可以按场景筛选、搜索、收藏，还能回到最近用过的对话。 */
export default function WorkbenchPage() {
  const { data } = useAppState();
  const { message: messageApi } = App.useApp();
  const navigate = useNavigate();
  const [board, setBoard] = useState<Workbench | null>(null);
  const [failed, setFailed] = useState(false);
  const [scene, setScene] = useState('all');
  const [keyword, setKeyword] = useState('');

  const load = useCallback(async () => {
    try {
      setBoard(await api<Workbench>('/workbench'));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleFavorite = async (app: WorkbenchApp) => {
    try {
      await api(`/apps/${app.id}/favorite`, { method: app.favorite ? 'DELETE' : 'POST' });
      await load();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '操作失败');
    }
  };

  const visible = useMemo(() => {
    const word = keyword.trim().toLowerCase();
    return (board?.apps ?? []).filter(
      (app) =>
        (scene === 'all' || app.scene === scene) &&
        (!word || `${app.name}${app.description}`.toLowerCase().includes(word)),
    );
  }, [board, scene, keyword]);

  const greeting = () => {
    const hour = new Date().getHours();
    return hour < 12 ? '早上好' : hour < 18 ? '下午好' : '晚上好';
  };

  const appCard = (app: WorkbenchApp) => (
    <div
      key={app.id}
      className="wb-app"
      role="link"
      tabIndex={0}
      aria-label={`打开应用 ${app.name}`}
      onClick={() => navigate(`/apps/${app.id}`)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          navigate(`/apps/${app.id}`);
        }
      }}
    >
      <Button
        type="text"
        size="small"
        className={app.favorite ? 'wb-star wb-star-on' : 'wb-star'}
        icon={app.favorite ? <StarFilled style={{ color: '#f5a623' }} /> : <StarOutlined />}
        aria-label={app.favorite ? `取消收藏 ${app.name}` : `收藏 ${app.name}`}
        onClick={(event) => {
          event.stopPropagation();
          void toggleFavorite(app);
        }}
      />
      <div className="wb-app-head">
        <AppIcon icon={app.icon} color={app.color} size={40} />
        <div>
          <strong>{app.name}</strong>
          <small>{app.sceneLabel}</small>
        </div>
      </div>
      <p>{app.description || '还没有简介'}</p>
      <div className="wb-app-foot">
        <span>近 7 天被使用 {app.stats.runs7d} 次</span>
        <span>{app.liveVersion ? `v${app.liveVersion}` : ''}</span>
      </div>
    </div>
  );

  return (
    <PageFrame title="工作台" description="你可以使用的 AI 应用都在这里。" >
      <div className="wb-hero">
        <div>
          <Typography.Title level={2}>
            {greeting()}，{board?.user.name ?? data.user?.name}
          </Typography.Title>
          <p>{board?.user.deptName || data.user?.deptName || '未分配部门'} · 点开一个应用就能开始用</p>
        </div>
        <div className="wb-month" aria-label="本月沉淀">
          <div className="wb-month-item">
            <strong>{board?.month.runs ?? 0}</strong>
            <span>本月应用调用</span>
          </div>
          <div className="wb-month-item">
            <strong>{board?.month.users ?? 0}</strong>
            <span>覆盖员工</span>
          </div>
          <div className="wb-month-item">
            <strong>{board?.month.newChunks ?? 0}</strong>
            <span>新增知识片段</span>
          </div>
        </div>
      </div>

      {failed ? <Alert showIcon type="error" title="暂时没有读到工作台数据" className="page-alert" /> : null}

      {board?.recent.length ? (
        <section className="wb-section" aria-label="最近使用">
          <Typography.Title level={3}>最近使用</Typography.Title>
          <div className="wb-recent">
            {board.recent.map((item) => (
              <button
                key={item.conversationId}
                type="button"
                className="wb-recent-item"
                onClick={() => navigate(`/apps/${item.appId}?conversation=${item.conversationId}`)}
              >
                <AppIcon icon={item.appIcon} color={item.appColor} size={32} />
                <span>
                  <strong>{item.appName}</strong>
                  <small>
                    {item.title} · {shortTime(item.updatedAt)}
                  </small>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {board?.favorites.length ? (
        <section className="wb-section" aria-label="我的收藏">
          <Typography.Title level={3}>我的收藏</Typography.Title>
          <div className="wb-grid">{board.favorites.map(appCard)}</div>
        </section>
      ) : null}

      <section className="wb-section" aria-label="全部应用">
        <div className="wb-toolbar">
          <Typography.Title level={3} style={{ margin: 0 }}>全部应用</Typography.Title>
          <Segmented
            value={scene}
            onChange={setScene}
            options={[
              { value: 'all', label: `全部 ${board?.apps.length ?? 0}` },
              ...(board?.scenes ?? []).filter((item) => item.count > 0).map((item) => ({ value: item.key, label: `${item.label} ${item.count}` })),
            ]}
          />
          <div className="wb-search">
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="搜索应用"
              aria-label="搜索应用"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
            />
            {/* 不挂应用的提问：仍用左侧菜单里的对话页，问的话不进某个应用的对话日志。 */}
            <Button onClick={() => navigate('/chat')}>直接问</Button>
          </div>
        </div>
        {visible.length ? (
          <div className="wb-grid">{visible.map(appCard)}</div>
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={board ? (keyword || scene !== 'all' ? '没有符合条件的应用' : '还没有对你开放的应用，请联系应用开发者或管理员') : '正在读取'}
          />
        )}
      </section>
    </PageFrame>
  );
}
