import { useCallback, useEffect, useState } from 'react';
import { CopyOutlined, LinkOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Card, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Table, Tag, Typography } from 'antd';
import { ApiError, api } from '../../api';
import { shortTime } from '../../appDomain';
import { linkStatusLabels, shareUrl, writeToolsLabels, writeToolsOptions, type ShareLink, type WriteToolsPolicy } from '../../opsDomain';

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

/** 分享链接：给没有账号的人一个临时入口，可以设有效期和最多能问几次，随时撤销。 */
export default function ShareLinksCard({ appId, usable, canWrite }: { appId: string; usable: boolean; canWrite: boolean }) {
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
        body: JSON.stringify({ name: values.name ?? '', expiresInDays: values.expiresInDays || null, maxUses: values.maxUses ?? null, writeTools: values.writeTools ?? 'off' }),
      });
      setOpen(false);
      await load();
      if (link.token) {
        const url = shareUrl(link.token);
        if (await copyText(url, modal, '分享链接')) {
          messageApi.success('链接已创建并复制，发给别人就能用');
        }
      }
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '创建失败');
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (item: ShareLink) => {
    try {
      await api(`/apps/${appId}/share-links/${item.id}`, { method: 'DELETE' });
      await load();
      messageApi.success('链接已撤销，别人再打开会提示失效');
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '撤销失败');
    }
  };

  return (
    <Card
      className="channel-card"
      title="分享链接"
      extra={
        <Button type="primary" icon={<PlusOutlined />} disabled={!usable} onClick={() => { form.resetFields(); setOpen(true); }}>
          创建分享链接
        </Button>
      }
    >
      <Typography.Paragraph type="secondary">
        拿到链接的人不用登录就能向这个应用提问。他们看不到提示词，也查不到只给部门看的资料。
      </Typography.Paragraph>
      <Table<ShareLink>
        rowKey="id"
        size="middle"
        dataSource={items}
        pagination={{ pageSize: 5, hideOnSinglePage: true }}
        locale={{ emptyText: '还没有分享链接' }}
        columns={[
          { title: '备注', render: (_, row) => row.name || '（没写备注）' },
          { title: '状态', width: 100, render: (_, row) => <Tag color={linkStatusLabels[row.status].color}>{linkStatusLabels[row.status].label}</Tag> },
          { title: '有效期至', width: 130, render: (_, row) => (row.expiresAt ? shortTime(row.expiresAt) : '永久') },
          { title: '提问次数', width: 110, render: (_, row) => (row.maxUses ? `${row.uses} / ${row.maxUses}` : `${row.uses}`) },
          { title: '打开次数', dataIndex: 'views', width: 90 },
          ...(canWrite ? [{ title: '匿名写操作', width: 110, render: (_: unknown, row: ShareLink) => writeToolsLabels[row.writeTools] }] : []),
          {
            title: '操作',
            width: 190,
            render: (_, row) => (
              <Space size={0}>
                {row.token && row.status === 'active' ? (
                  <Button type="link" icon={<CopyOutlined />} onClick={() => void copyText(shareUrl(row.token!), modal, '分享链接').then((ok) => ok && messageApi.success('已复制'))}>
                    复制链接
                  </Button>
                ) : null}
                {row.status !== 'revoked' ? (
                  <Popconfirm title="撤销后这个链接立刻失效，确定吗？" okText="撤销" cancelText="取消" onConfirm={() => void revoke(row)}>
                    <Button type="link" danger>撤销</Button>
                  </Popconfirm>
                ) : null}
              </Space>
            ),
          },
        ]}
      />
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
          <Form.Item name="maxUses" label="最多能提问几次（不填就是不限）">
            <InputNumber aria-label="最多提问次数" min={1} max={100000} style={{ width: '100%' }} placeholder="不限" />
          </Form.Item>
          {canWrite ? (
            <Form.Item name="writeTools" label="匿名访问时，会修改数据的工具（如创建工单）" extra="拿到链接的人没有登录，来历不明。「关闭」：匿名访问时模型用不到这些工具；「需访客确认」：每次执行前都会弹出确认卡片。">
              <Select aria-label="匿名写操作" options={writeToolsOptions} />
            </Form.Item>
          ) : null}
        </Form>
      </Modal>
    </Card>
  );
}
