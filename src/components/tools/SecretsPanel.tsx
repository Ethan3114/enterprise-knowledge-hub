import { useState } from 'react';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, App, Button, Form, Input, Modal, Table, Tag, Typography } from 'antd';
import { ApiError, api } from '../../api';
import { shortTime } from '../../appDomain';
import type { Secret } from '../../toolsDomain';

interface SecretsPanelProps {
  secrets: Secret[];
  /** 只有管理员能新增、换值和删除 */
  canManage: boolean;
  onChanged: () => void;
}

interface SecretForm {
  name: string;
  value: string;
  note: string;
}

/** 新增或更换。表单跟着弹窗一起出现、一起拆掉，关掉之后输入框里的钥匙不会留在页面上。 */
function SecretEditor({
  target,
  onClose,
  onSaved,
}: {
  target: Secret | 'new';
  onClose: () => void;
  onSaved: () => void;
}) {
  const { message: messageApi } = App.useApp();
  const [form] = Form.useForm<SecretForm>();
  const [busy, setBusy] = useState(false);
  const isNew = target === 'new';

  const submit = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setBusy(true);
    try {
      if (isNew) {
        await api('/secrets', { method: 'POST', body: JSON.stringify(values) });
      } else {
        await api(`/secrets/${target.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ note: values.note, ...(values.value ? { value: values.value } : {}) }),
        });
      }
      messageApi.success('已保存');
      onSaved();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={isNew ? '新增密钥' : '更换密钥'}
      okText="保存"
      cancelText="取消"
      confirmLoading={busy}
      onOk={() => void submit()}
      onCancel={onClose}
      mask={{ closable: false }}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={isNew ? { name: '', value: '', note: '' } : { name: target.name, value: '', note: target.note }}
      >
        <Form.Item name="name" label="名称" rules={[{ required: true, whitespace: true, message: '请填写名称' }, { max: 40, message: '不要超过 40 个字' }]}>
          <Input placeholder="例如：订单系统令牌" disabled={!isNew} />
        </Form.Item>
        <Form.Item
          name="value"
          label={isNew ? '密钥的值' : '新的钥匙（不换就留空）'}
          rules={isNew ? [{ required: true, message: '请填写密钥的值' }] : []}
        >
          <Input.Password autoComplete="off" placeholder="保存后不会再显示" />
        </Form.Item>
        <Form.Item name="note" label="备注">
          <Input placeholder="这个密钥是干什么用的" maxLength={100} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 密钥库：存放工具要用的 API 密钥，以及模型服务商的 API Key（B4 起，自动放进来）。值加密保存，页面上永远看不到，只能新增或换成新的。 */
export default function SecretsPanel({ secrets, canManage, onChanged }: SecretsPanelProps) {
  const { message: messageApi, modal } = App.useApp();
  const [editing, setEditing] = useState<Secret | 'new' | null>(null);

  const open = (target: Secret | 'new') => setEditing(target);

  const remove = (secret: Secret) => {
    modal.confirm({
      title: `删除密钥「${secret.name}」？`,
      content: secret.usedBy.length
        ? `正在被 ${secret.usedBy.join('、')} 使用。删除后，这些工具会跟着失效。`
        : '删除后无法恢复。',
      okText: '确认删除',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await api(`/secrets/${secret.id}`, { method: 'DELETE' });
          messageApi.success('已删除');
          onChanged();
        } catch (error) {
          messageApi.error(error instanceof ApiError ? error.message : '删除失败');
        }
      },
    });
  };

  return (
    <div className="secrets-panel">
      <Alert
        showIcon
        type="info"
        title="页面上看不到钥匙原文"
        description="钥匙加密存在服务器上。这一页只有名字、用途和更新时间，保存之后不会再显示原文，调用记录里也不会出现。「模型服务商」的钥匙是添加服务商时自动放进来的：想轮换就点「更换」；要删除请到「模型」页删除对应的服务商。"
        className="page-alert"
      />
      <div className="secrets-toolbar">
        {canManage ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => open('new')}>新增密钥</Button>
        ) : (
          <Typography.Text type="secondary">只有平台管理员能新增、更换或删除密钥；你在配置工具时可以按名字选用。</Typography.Text>
        )}
      </div>
      <Table<Secret>
        rowKey="id"
        size="middle"
        pagination={false}
        dataSource={secrets}
        locale={{ emptyText: '还没有密钥' }}
        columns={[
          { title: '名称', dataIndex: 'name', render: (name: string) => <code>{name}</code> },
          {
            title: '用途',
            dataIndex: 'purpose',
            width: 120,
            render: (purpose: Secret['purpose']) => (purpose === 'provider' ? <Tag color="purple">模型服务商</Tag> : <Tag>工具鉴权</Tag>),
          },
          { title: '更新时间', dataIndex: 'updatedAt', width: 160, render: (value: string) => shortTime(value) },
          ...(canManage
            ? [
                {
                  title: '操作',
                  key: 'actions',
                  width: 168,
                  render: (_: unknown, secret: Secret) => (
                    <div className="secrets-actions">
                      <Button size="small" icon={<EditOutlined />} onClick={() => open(secret)} aria-label={`更换密钥 ${secret.name}`}>
                        更换
                      </Button>
                      <Button
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        disabled={secret.purpose === 'provider'}
                        title={secret.purpose === 'provider' ? '随模型服务商一起删除' : undefined}
                        onClick={() => remove(secret)}
                        aria-label={`删除密钥 ${secret.name}`}
                      >
                        删除
                      </Button>
                    </div>
                  ),
                },
              ]
            : []),
        ]}
      />
      {editing ? <SecretEditor target={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); onChanged(); }} /> : null}
    </div>
  );
}
