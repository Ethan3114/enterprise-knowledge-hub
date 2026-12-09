import { useCallback, useEffect, useState } from 'react';
import { CopyOutlined, ExportOutlined, LinkOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Card, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Tag, Typography } from 'antd';
import { ApiError, api } from '../../api';
import { shortTime } from '../../appDomain';
import { linkStatusLabels, shareUrl, type ShareLink, type WriteToolsPolicy } from '../../opsDomain';
import GuestWriteChoice from './GuestWriteChoice';

const expiryOptions = [
  { value: 1, label: '1 天' },
  { value: 7, label: '7 天' },
  { value: 30, label: '30 天' },
  { value: 0, label: '永久有效' },
];

/** 复制文字到剪贴板；浏览器不让用（比如非 https 的内网地址）时，弹出一个可手动复制的框。 */
export async function copyText(text: string, modal: ReturnType<typeof App.useApp>['modal'], title: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    modal.info({ title, content: <Input.TextArea readOnly autoSize value={text} />, okText: '好' });
    return false;
  }
}

/** 一条免登录链接：网址旁边是「复制」和「打开」，下面是有效期、次数和访客改数据。 */
function LinkPanel({ link, onChanged }: { link: ShareLink; onChanged: () => Promise<void> }) {
  const { message: messageApi, modal } = App.useApp();
  const [expiresChoice, setExpiresChoice] = useState<number | 'keep'>('keep');
  const [maxUses, setMaxUses] = useState<number | null>(link.maxUses);
  const [writeTools, setWriteTools] = useState<WriteToolsPolicy>(link.writeTools || 'off');
  const [saving, setSaving] = useState(false);
  const currentPolicy = link.writeTools || 'off';
  const dirty = expiresChoice !== 'keep' || maxUses !== link.maxUses || writeTools !== currentPolicy;
  const keepLabel = link.expiresAt ? `保持当前（至 ${shortTime(link.expiresAt)}）` : '保持当前（永久有效）';

  useEffect(() => {
    setExpiresChoice('keep');
    setMaxUses(link.maxUses);
    setWriteTools(link.writeTools || 'off');
  }, [link.id, link.expiresAt, link.maxUses, link.writeTools]);

  const save = async () => {
    const body: Record<string, unknown> = { writeTools };
    if (maxUses == null) {
      body.clearMaxUses = true;
    } else {
      body.maxUses = maxUses;
    }
    if (expiresChoice === 0) {
      body.clearExpiry = true;
    } else if (expiresChoice !== 'keep') {
      body.expiresInDays = expiresChoice;
    }
    setSaving(true);
    try {
      await api(`/apps/${link.appId}/share-links/${link.id}`, { method: 'PATCH', body: JSON.stringify(body) });
      await onChanged();
      messageApi.success('链接设置已保存');
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const revoke = async () => {
    try {
      await api(`/apps/${link.appId}/share-links/${link.id}`, { method: 'DELETE' });
      await onChanged();
      messageApi.success('链接已撤销，别人再打开会提示失效');
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '撤销失败');
    }
  };

  const url = link.token ? shareUrl(link.token) : '';

  return (
    <article className="guest-link">
      <div className="guest-link-head">
        <strong>{link.name || '（没写备注）'}</strong>
        <Tag color={linkStatusLabels[link.status].color}>{linkStatusLabels[link.status].label}</Tag>
        <Typography.Text type="secondary">
          已提问 {link.maxUses ? `${link.uses} / ${link.maxUses}` : link.uses} 次 · 打开 {link.views} 次
        </Typography.Text>
      </div>
      {url && link.status === 'active' ? (
        <div className="guest-link-url">
          <Input readOnly value={url} aria-label="免登录链接" />
          <Button
            aria-label="复制"
            icon={<CopyOutlined />}
            onClick={() => void copyText(url, modal, '免登录链接').then((ok) => ok && messageApi.success('已复制'))}
          >
            复制
          </Button>
          <Button aria-label="打开" icon={<ExportOutlined />} onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}>
            打开
          </Button>
        </div>
      ) : null}
      {link.status !== 'revoked' ? (
        <>
          <div className="guest-link-fields">
            <div>
              <div className="guest-field-label">有效期</div>
              <Select
                aria-label="有效期"
                value={expiresChoice}
                style={{ width: '100%' }}
                onChange={(value) => setExpiresChoice(value)}
                options={[
                  { value: 'keep', label: keepLabel },
                  { value: 1, label: '改为 1 天' },
                  { value: 7, label: '改为 7 天' },
                  { value: 30, label: '改为 30 天' },
                  { value: 0, label: '改为永久有效' },
                ]}
              />
            </div>
            <div>
              <div className="guest-field-label">次数</div>
              <InputNumber
                aria-label="最多提问次数"
                min={1}
                max={100000}
                value={maxUses ?? null}
                style={{ width: '100%' }}
                placeholder="不限"
                onChange={(value) => setMaxUses(typeof value === 'number' ? value : null)}
              />
            </div>
            <div className="guest-write">
              <GuestWriteChoice value={writeTools} onChange={setWriteTools} />
            </div>
          </div>
          <Space>
            <Button type="primary" disabled={!dirty} loading={saving} onClick={() => void save()}>
              保存设置
            </Button>
            <Popconfirm title="撤销后这个链接立刻失效，确定吗？" okText="撤销" cancelText="取消" onConfirm={() => void revoke()}>
              <Button type="link" danger>撤销</Button>
            </Popconfirm>
          </Space>
        </>
      ) : null}
    </article>
  );
}

/** 免登录链接：给没有账号的人一个临时入口。有效期、次数和访客改数据都在链接下面。 */
export default function ShareLinksCard({ appId, usable }: { appId: string; usable: boolean }) {
  const { message: messageApi, modal } = App.useApp();
  const [items, setItems] = useState<ShareLink[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<{ name: string; expiresInDays: number; maxUses: number | null; writeTools: WriteToolsPolicy }>();

  const load = useCallback(async () => {
    setItems((await api<{ items: ShareLink[] }>(`/apps/${appId}/share-links`)).items);
  }, [appId]);

  useEffect(() => {
    void load().catch(() => messageApi.error('读取分享链接失败'));
  }, [load, messageApi]);

  const create = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setSaving(true);
    try {
      const link = await api<ShareLink>(`/apps/${appId}/share-links`, {
        method: 'POST',
        body: JSON.stringify({
          name: values.name ?? '',
          expiresInDays: values.expiresInDays || null,
          maxUses: values.maxUses ?? null,
          writeTools: values.writeTools ?? 'off',
        }),
      });
      setOpen(false);
      await load();
      if (link.token) {
        const url = shareUrl(link.token);
        if (await copyText(url, modal, '免登录链接')) {
          messageApi.success('链接已创建并复制。点「打开」可以进访客页');
        }
      }
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '创建失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      className="channel-card"
      title="免登录链接"
      extra={
        <Button type="primary" icon={<PlusOutlined />} disabled={!usable} onClick={() => { form.resetFields(); setOpen(true); }}>
          创建分享链接
        </Button>
      }
    >
      <Typography.Paragraph type="secondary">
        生成分享链接，可设置有效期与访问次数。拿到链接的人不用登录就能提问，看不到提示词，也查不到只给部门看的资料。
        「复制」和「打开」在链接旁边；「打开」进入只有对话的访客页。
      </Typography.Paragraph>
      {items.length ? items.map((item) => <LinkPanel key={item.id} link={item} onChanged={load} />) : (
        <Typography.Text type="secondary">还没有分享链接</Typography.Text>
      )}
      <Modal
        open={open}
        title={<Space><LinkOutlined />创建分享链接</Space>}
        okText="创建并复制"
        cancelText="取消"
        confirmLoading={saving}
        onOk={() => void create()}
        onCancel={() => setOpen(false)}
        mask={{ closable: false }}
        destroyOnHidden
        forceRender
      >
        <Form name="shareLink" form={form} layout="vertical" initialValues={{ expiresInDays: 7, writeTools: 'off' }} preserve={false}>
          <Form.Item name="name" label="备注（只有你自己看得到）">
            <Input maxLength={40} placeholder="例如：发给合作方的试用链接" />
          </Form.Item>
          <Form.Item name="expiresInDays" label="有效期">
            <Select aria-label="有效期" options={expiryOptions} />
          </Form.Item>
          <Form.Item name="maxUses" label="次数（不填就是不限）">
            <InputNumber aria-label="最多提问次数" min={1} max={100000} style={{ width: '100%' }} placeholder="不限" />
          </Form.Item>
          <Form.Item name="writeTools">
            <GuestWriteChoice />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
