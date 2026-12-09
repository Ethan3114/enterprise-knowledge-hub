import { useCallback, useEffect, useState } from 'react';
import { CopyOutlined, KeyOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Form, Input, InputNumber, Modal, Popconfirm, Table, Tag, Typography } from 'antd';
import { ApiError, api } from '../../api';
import { shortTime } from '../../appDomain';
import { curlExample, writeToolsLabels, type ApiKey, type WriteToolsPolicy } from '../../opsDomain';
import GuestWriteChoice from './GuestWriteChoice';
import { copyText } from './ShareLinksCard';

/** 对外 API 密钥：别的程序拿着它，用和 ChatGPT 一样的格式来调用这个应用。密钥只在创建时显示一次。 */
export default function ApiKeysCard({ appId, usable, pausable }: { appId: string; usable: boolean; pausable: boolean }) {
  const { message: messageApi, modal } = App.useApp();
  const [items, setItems] = useState<ApiKey[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const [editing, setEditing] = useState<ApiKey | null>(null);
  const [form] = Form.useForm<{ name: string; dailyTokenQuota: number | null; rateLimitPerMin: number; writeTools: WriteToolsPolicy }>();
  const [editForm] = Form.useForm<{ dailyTokenQuota: number | null; rateLimitPerMin: number; writeTools: WriteToolsPolicy }>();

  const load = useCallback(async () => {
    setItems((await api<{ items: ApiKey[] }>(`/apps/${appId}/api-keys`)).items);
  }, [appId]);

  useEffect(() => {
    void load().catch(() => messageApi.error('读取 API 密钥失败'));
  }, [load, messageApi]);

  useEffect(() => {
    if (!editing) {
      return;
    }
    editForm.setFieldsValue({
      dailyTokenQuota: editing.dailyTokenQuota,
      rateLimitPerMin: editing.rateLimitPerMin,
      writeTools: editing.writeTools || 'off',
    });
  }, [editing, editForm]);

  const create = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setSaving(true);
    try {
      const result = await api<{ key: ApiKey; secret: string }>(`/apps/${appId}/api-keys`, {
        method: 'POST',
        body: JSON.stringify({ name: values.name.trim(), dailyTokenQuota: values.dailyTokenQuota ?? null, rateLimitPerMin: values.rateLimitPerMin, writeTools: values.writeTools ?? 'off' }),
      });
      setOpen(false);
      setSecret(result.secret);
      await load();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '创建失败');
    } finally {
      setSaving(false);
    }
  };

  const saveEdit = async () => {
    if (!editing) {
      return;
    }
    const values = await editForm.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setSaving(true);
    try {
      await api(`/apps/${appId}/api-keys/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          dailyTokenQuota: values.dailyTokenQuota ?? null,
          rateLimitPerMin: values.rateLimitPerMin,
          writeTools: values.writeTools ?? 'off',
        }),
      });
      setEditing(null);
      await load();
      messageApi.success('密钥设置已保存');
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (item: ApiKey) => {
    try {
      await api(`/apps/${appId}/api-keys/${item.id}`, { method: 'DELETE' });
      await load();
      messageApi.success('密钥已撤销');
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '撤销失败');
    }
  };

  const active = items.filter((item) => !item.revoked);

  return (
    <Card
      className="channel-card"
      title="API 密钥（OpenAI 兼容）"
      extra={
        <Button type="primary" icon={<PlusOutlined />} disabled={!usable} onClick={() => { form.resetFields(); setOpen(true); }}>
          创建密钥
        </Button>
      }
    >
      <Typography.Paragraph type="secondary">
        程序员可以用密钥把这个应用接进自己的系统。每个密钥只能用在这一个应用上，有每分钟次数限制，还可以设每天的 Token 额度。
      </Typography.Paragraph>
      <Table<ApiKey>
        rowKey="id"
        size="middle"
        dataSource={active}
        pagination={{ pageSize: 5, hideOnSinglePage: true }}
        locale={{ emptyText: '还没有 API 密钥' }}
        columns={[
          { title: '名称', dataIndex: 'name' },
          { title: '密钥', width: 170, render: (_, row) => <Typography.Text code>{row.masked}</Typography.Text> },
          { title: '每分钟上限', width: 110, render: (_, row) => `${row.rateLimitPerMin} 次` },
          {
            title: '今日 Token',
            width: 150,
            render: (_, row) => (row.dailyTokenQuota ? `${row.usedToday} / ${row.dailyTokenQuota}` : `${row.usedToday}（不限额）`),
          },
          { title: '访客改数据', width: 200, render: (_, row) => writeToolsLabels[row.writeTools] || '不允许访客改数据' },
          { title: '最近使用', width: 120, render: (_, row) => (row.lastUsedAt ? shortTime(row.lastUsedAt) : <Tag>没用过</Tag>) },
          {
            title: '操作',
            width: 140,
            render: (_, row) => (
              <>
                <Button
                  type="link"
                  onClick={() => {
                    editForm.setFieldsValue({
                      dailyTokenQuota: row.dailyTokenQuota,
                      rateLimitPerMin: row.rateLimitPerMin,
                      writeTools: row.writeTools || 'off',
                    });
                    setEditing(row);
                  }}
                >
                  编辑
                </Button>
                <Popconfirm title="撤销后用这个密钥的程序会立刻失效，确定吗？" okText="撤销" cancelText="取消" onConfirm={() => void revoke(row)}>
                  <Button type="link" danger>撤销</Button>
                </Popconfirm>
              </>
            ),
          },
        ]}
      />
      <Typography.Paragraph type="secondary" className="small-text" style={{ marginTop: 12 }}>
        调用地址：<Typography.Text code>{window.location.origin}/v1/chat/completions</Typography.Text>
      </Typography.Paragraph>
      <div className="guest-code-head">
        <Typography.Text type="secondary">调用示例</Typography.Text>
        <Button aria-label="复制代码" size="small" icon={<CopyOutlined />} onClick={() => void copyText(curlExample('你的密钥'), modal, '调用示例').then((ok) => ok && messageApi.success('已复制'))}>
          复制代码
        </Button>
      </div>
      <pre className="channel-curl" aria-label="调用示例">{curlExample('你的密钥')}</pre>
      {pausable ? (
        <Typography.Paragraph className="guest-resume-note">
          如果流程停下来等填写，把答案交回去再继续。上面的示例是一次问完就结束。返回里如果有 requires_action，用同一把密钥请求里面的 resume_url，带上 resume_token，以及填写的 answer、点选的 choice，或确认用的 approve。给人用的续答在免登录链接打开的访客页里完成。
        </Typography.Paragraph>
      ) : null}

      <Modal
        open={open}
        title={<><KeyOutlined /> 创建 API 密钥</>}
        okText="创建"
        cancelText="取消"
        confirmLoading={saving}
        onOk={() => void create()}
        onCancel={() => setOpen(false)}
        mask={{ closable: false }}
        destroyOnHidden
        forceRender
      >
        <Form name="apiKey" form={form} layout="vertical" initialValues={{ rateLimitPerMin: 30, writeTools: 'off' }} preserve={false}>
          <Form.Item name="name" label="名称（记住它给谁用）" rules={[{ required: true, whitespace: true, message: '请给密钥起个名字' }]}>
            <Input maxLength={40} placeholder="例如：官网客服机器人" />
          </Form.Item>
          <Form.Item name="rateLimitPerMin" label="每分钟最多调用几次">
            <InputNumber aria-label="每分钟上限" min={1} max={600} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="dailyTokenQuota" label="每天最多消耗多少 Token（不填就是不限）">
            <InputNumber aria-label="每日额度" min={1000} style={{ width: '100%' }} placeholder="不限" />
          </Form.Item>
          <Form.Item name="writeTools">
            <GuestWriteChoice />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={editing !== null}
        title="编辑 API 密钥"
        okText="保存"
        cancelText="取消"
        confirmLoading={saving}
        onOk={() => void saveEdit()}
        onCancel={() => setEditing(null)}
        mask={{ closable: false }}
        destroyOnHidden
        forceRender
      >
        <Form name="apiKeyEdit" form={editForm} layout="vertical" initialValues={{ rateLimitPerMin: 30, writeTools: 'off' }} preserve={false}>
          <Form.Item name="rateLimitPerMin" label="每分钟最多调用几次">
            <InputNumber aria-label="每分钟上限" min={1} max={600} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="dailyTokenQuota" label="每天最多消耗多少 Token（不填就是不限）">
            <InputNumber aria-label="每日额度" min={1000} style={{ width: '100%' }} placeholder="不限" />
          </Form.Item>
          <Form.Item name="writeTools">
            <GuestWriteChoice />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={secret !== null}
        title="请立刻复制你的密钥"
        footer={<Button type="primary" onClick={() => setSecret(null)}>我已保存好</Button>}
        onCancel={() => setSecret(null)}
        mask={{ closable: false }}
        keyboard={false}
        destroyOnHidden
        width={620}
      >
        <Alert showIcon type="warning" className="page-alert" title="关掉这个窗口后就再也看不到完整密钥了，系统里只保存了它的“指纹”。丢了只能撤销再建一个。" />
        <div className="channel-secret">
          <Typography.Text code data-testid="api-secret">{secret}</Typography.Text>
          <Button icon={<CopyOutlined />} onClick={() => secret && void copyText(secret, modal, 'API 密钥').then((ok) => ok && messageApi.success('已复制'))}>
            复制
          </Button>
        </div>
        <pre className="channel-curl">{secret ? curlExample(secret) : ''}</pre>
      </Modal>
    </Card>
  );
}
