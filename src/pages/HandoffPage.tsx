import { useCallback, useEffect, useRef, useState } from 'react';
import { CustomerServiceOutlined, FileSearchOutlined, SendOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Empty, Input, Modal, Segmented, Space, Tag, Typography } from 'antd';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api';
import { shortTime } from '../appDomain';
import StepBar from '../components/StepBar';
import PageFrame from '../components/PageFrame';
import {
  handoffStatusLabels,
  type Handoff,
  type HandoffDetail,
  type HandoffSummary,
  type HandoffView,
} from '../handoffDomain';
import { useAppState } from '../state/AppState';

interface ListResult {
  items: Handoff[];
  summary: HandoffSummary;
}

const LIST_POLL_MS = 8_000;
const DETAIL_POLL_MS = 4_000;
const statusColors = { pending: 'warning', claimed: 'processing', closed: 'default' } as const;

/**
 * 待处理台：从看板「最新差评与转人工」的「去处理」进来。
 * 只有管理员，以及成员页勾了「可以接人工单」的人能进（路由和接口各自校验）。
 */
export default function HandoffPage() {
  const { message: messageApi } = App.useApp();
  const { data } = useAppState();
  const [view, setView] = useState<HandoffView>('pending');
  const [list, setList] = useState<ListResult>({ items: [], summary: { pending: 0, claimed: 0, mine: 0, overdue: 0 } });
  const [loadingList, setLoadingList] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<HandoffDetail | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeNote, setCloseNote] = useState('');
  const transcriptEnd = useRef<HTMLDivElement>(null);
  const lastMessageCount = useRef(0);

  const loadList = useCallback(async () => {
    try {
      const result = await api<ListResult>(`/handoffs?view=${view}`);
      setList(result);
      // 通知外壳立刻更新菜单角标，不用等它自己的 15 秒轮询
      window.dispatchEvent(new CustomEvent('handoff-pending', { detail: result.summary.pending }));
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '读取列表失败');
    } finally {
      setLoadingList(false);
    }
  }, [view, messageApi]);

  useEffect(() => {
    setLoadingList(true);
    void loadList();
    const timer = window.setInterval(() => void loadList(), LIST_POLL_MS);
    return () => window.clearInterval(timer);
  }, [loadList]);

  const loadDetail = useCallback(async (id: string) => {
    try {
      setDetail(await api<HandoffDetail>(`/handoffs/${id}`));
    } catch {
      setDetail(null);
    }
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return undefined;
    }
    void loadDetail(selectedId);
    const timer = window.setInterval(() => void loadDetail(selectedId), DETAIL_POLL_MS);
    return () => window.clearInterval(timer);
  }, [selectedId, loadDetail]);

  // 有新消息（用户追问）时滚到底部
  useEffect(() => {
    const count = detail?.messages.length ?? 0;
    if (count !== lastMessageCount.current) {
      lastMessageCount.current = count;
      transcriptEnd.current?.scrollIntoView?.({ block: 'end' });
    }
  }, [detail?.messages.length]);

  const act = async (path: string, body: object, success?: string) => {
    if (!detail) {
      return false;
    }
    setBusy(true);
    try {
      await api(`/handoffs/${detail.id}/${path}`, { method: 'POST', body: JSON.stringify(body) });
      if (success) {
        messageApi.success(success);
      }
      await Promise.all([loadDetail(detail.id), loadList()]);
      return true;
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '操作失败');
      // 别人抢先接单之类：刷新一下看到最新状态
      void loadDetail(detail.id);
      void loadList();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const sendReply = async () => {
    if (!reply.trim()) {
      return;
    }
    if (await act('reply', { content: reply }, '已发送')) {
      setReply('');
    }
  };

  const confirmClose = async () => {
    if (await act('close', { note: closeNote }, '已结案')) {
      setClosing(false);
      setCloseNote('');
    }
  };

  const tabs: Array<{ value: HandoffView; label: string }> = [
    { value: 'pending', label: `待接单 ${list.summary.pending}` },
    { value: 'mine', label: `我在处理 ${list.summary.mine}` },
    { value: 'claimed', label: `处理中 ${list.summary.claimed}` },
    { value: 'closed', label: '已结案' },
  ];
  const canOpenInsights = data.role === 'admin' || data.role === 'manager' || data.role === 'developer';

  return (
    <PageFrame
      title="待处理台"
      description="从看板的转人工列表进来。接单后可以在对话里回复，处理不了就放回待接单，处理完点「结案」。管理员可以把别人正在处理的单接过来。"
      titleExtra={
        canOpenInsights ? (
          <Link to="/insights">
            <Button>返回看板</Button>
          </Link>
        ) : null
      }
    >
      <div className="handoff-shell">
        <Card className="handoff-list-card" styles={{ body: { padding: 0 } }}>
          <div className="handoff-tabs">
            <Segmented<HandoffView> block value={view} onChange={(value) => { setView(value); setSelectedId(null); }} options={tabs} />
          </div>
          {list.summary.overdue ? (
            <Alert showIcon type="warning" className="handoff-overdue" title={`有 ${list.summary.overdue} 单等得太久了，请尽快接单`} />
          ) : null}
          {list.items.length ? (
            <ul className="handoff-list" aria-label="转人工列表">
              {list.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={item.id === selectedId ? 'handoff-item handoff-item-active' : 'handoff-item'}
                    onClick={() => setSelectedId(item.id)}
                  >
                    <span className="handoff-item-top">
                      <strong>{item.userName || '访客'}</strong>
                      <Tag color={statusColors[item.status]}>{handoffStatusLabels[item.status]}</Tag>
                    </span>
                    <span className="handoff-item-reason">{item.reason || '用户要求人工处理'}</span>
                    <span className="handoff-item-meta">
                      {item.appName} · {shortTime(item.createdAt)}
                      {item.status === 'pending' ? (
                        <Tag color={item.overdue ? 'error' : 'default'} className="handoff-wait">已等 {item.waitingMinutes} 分钟</Tag>
                      ) : item.assigneeName ? (
                        <> · {item.assigneeName}</>
                      ) : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty
              className="handoff-empty"
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={loadingList ? '正在读取' : view === 'pending' ? '现在没有人在等，真好' : '这里还没有记录'}
            />
          )}
        </Card>

        <Card className="handoff-detail-card" styles={{ body: { padding: 0 } }}>
          {!detail ? (
            <Empty
              className="handoff-empty"
              image={<CustomerServiceOutlined style={{ fontSize: 40, color: '#b6b6c0' }} />}
              description="从左边选一单，查看对话并接单"
            />
          ) : (
            <>
              <div className="handoff-detail-head">
                <div>
                  <Space size={8} wrap>
                    <Typography.Title level={4} style={{ margin: 0 }}>{detail.userName || '访客'}</Typography.Title>
                    <Tag color={statusColors[detail.status]}>{handoffStatusLabels[detail.status]}</Tag>
                    {detail.assigneeName ? <Tag>{detail.assigneeName} 处理中</Tag> : null}
                  </Space>
                  <div className="handoff-detail-sub">
                    <Typography.Text type="secondary">{detail.appName} · {shortTime(detail.createdAt)} 转入</Typography.Text>
                  </div>
                  <div className="handoff-reason">
                    <Typography.Text strong>转人工原因：</Typography.Text>
                    <Typography.Text>{detail.reason || '用户要求人工处理'}</Typography.Text>
                  </div>
                </div>
                <Space wrap>
                  {detail.status === 'pending' ? (
                    <Button type="primary" loading={busy} onClick={() => void act('claim', {}, '已接单')}>接单</Button>
                  ) : null}
                  {detail.canTakeover ? (
                    <Button loading={busy} onClick={() => void act('claim', { takeover: true }, '已接管')}>接管</Button>
                  ) : null}
                  {detail.status === 'claimed' && detail.canHandle ? (
                    <>
                      <Button loading={busy} onClick={() => void act('release', {}, '已放回待接单')}>放回待接单</Button>
                      <Button type="primary" danger ghost onClick={() => setClosing(true)}>结案</Button>
                    </>
                  ) : null}
                  {detail.canOpenLog && detail.logId ? (
                    <Link to={`/apps/${detail.appId}/edit?tab=logs&log=${detail.logId}`}>
                      <Button icon={<FileSearchOutlined />}>查看运行日志</Button>
                    </Link>
                  ) : null}
                </Space>
              </div>

              {detail.steps.length ? (
                <div className="handoff-steps">
                  <Typography.Text type="secondary" className="small-text">AI 转人工之前做了什么</Typography.Text>
                  <StepBar steps={detail.steps} />
                </div>
              ) : null}

              <div className="handoff-transcript" role="log" aria-label="对话记录">
                {detail.messages.map((message) => (
                  <div
                    key={message.id}
                    className={`handoff-msg ${message.role === 'user' ? 'handoff-msg-user' : message.author ? 'handoff-msg-human' : 'handoff-msg-ai'}`}
                  >
                    <span className="handoff-msg-who">
                      {message.role === 'user' ? detail.userName || '用户' : message.author ? `人工 · ${message.author}` : 'AI 助手'}
                    </span>
                    <div className="handoff-msg-body">{message.content || '（没有文字内容）'}</div>
                  </div>
                ))}
                <div ref={transcriptEnd} />
              </div>

              {detail.status === 'closed' ? (
                <Alert
                  showIcon
                  type="success"
                  className="handoff-closed"
                  title={`${detail.closedByName} 已于 ${shortTime(detail.closedAt)} 结案${detail.closeNote ? `：${detail.closeNote}` : ''}`}
                />
              ) : detail.canHandle ? (
                <div className="handoff-reply">
                  <Input.TextArea
                    aria-label="回复内容"
                    placeholder="写下要回复用户的话（Ctrl + Enter 发送）"
                    autoSize={{ minRows: 2, maxRows: 6 }}
                    value={reply}
                    maxLength={2000}
                    onChange={(event) => setReply(event.target.value)}
                    onPressEnter={(event) => {
                      if (event.ctrlKey || event.metaKey) {
                        event.preventDefault();
                        void sendReply();
                      }
                    }}
                  />
                  <Button type="primary" icon={<SendOutlined />} loading={busy} disabled={!reply.trim()} onClick={() => void sendReply()}>
                    发送回复
                  </Button>
                </div>
              ) : (
                <Alert
                  showIcon
                  type="info"
                  className="handoff-closed"
                  title={detail.status === 'pending' ? '先点「接单」，才能回复用户。' : `这单由 ${detail.assigneeName} 处理中，你可以查看但不能回复。`}
                />
              )}
            </>
          )}
        </Card>
      </div>

      <Modal
        open={closing}
        title="结案"
        okText="确认结案"
        cancelText="再想想"
        confirmLoading={busy}
        onOk={() => void confirmClose()}
        onCancel={() => setClosing(false)}
        destroyOnHidden
      >
        <Typography.Paragraph type="secondary">
          结案后，用户再提问就会交还给 AI 回答。可以写一句处理结果，会作为结束语发给用户。
        </Typography.Paragraph>
        <Input.TextArea aria-label="结案说明" rows={3} maxLength={500} placeholder="例如：已联系物流催件，预计明天送达。" value={closeNote} onChange={(event) => setCloseNote(event.target.value)} />
      </Modal>
    </PageFrame>
  );
}
