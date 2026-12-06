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

/** 密钥库：存放工具要用的 API 密钥，以及模型服务商的 API Key（B4 起，自动放进来）。值加密保存，页面上永远看不到，只能新增或换成新的。 */
export default function SecretsPanel({ secrets, canManage, onChanged }: SecretsPanelProps) {
  const { message: messageApi, modal } = App.useApp();
  const [editing, setEditing] = useState<Secret | 'new' | null>(null);
  const [busy, setBusy] = useState(false);
  const [form] = Form.useForm<SecretForm>();

  const open = (target: Secret | 'new') => {
    form.setFieldsValue(target === 'new' ? { name: '', value: '', note: '' } : { name: target.name, value: '', note: target.note });
    setEditing(target);
  };

  const submit = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values || !editing) {
      return;
    }
    setBusy(true);
    try {
      if (editing === 'new') {
        await api('/secrets', { method: 'POST', body: JSON.stringify(values) });
      } else {
        await api(`/secrets/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ note: values.note, ...(values.value ? { value: values.value } : {}) }),
        });
      }
      messageApi.success('已保存');
      setEditing(null);
      onChanged();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };

  const remove = (secret: Secret) => {
    modal.confirm({
      title: `删除密钥「${secret.name}」？`,
      content: secret.usedBy.length ? `它正被这些地方使用：${secret.usedBy.join('、')}，需要先改掉它们。` : '删除后无法恢复。',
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
        title="密钥只进不出"
        description="密钥的值加密保存在服务器上，保存后页面上不会再显示；工具调用日志里也不会出现它。「模型服务商」用途的密钥是添加服务商时自动放进来的：想轮换就点「修改」换新值；要删除请到「模型」页删除对应的服务商。"
        className="page-alert"
      />
      <div className="secrets-toolbar">
        {canManage ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => open('new')}>新增密钥</Button>
        ) : (
          <Typography.Text type="secondary">只有平台管理员能新增或修改密钥；你在配置工具时可以按名字选用。</Typography.Text>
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
            width: 110,
            render: (purpose: Secret['purpose']) => (purpose === 'provider' ? <Tag color="purple">模型服务商</Tag> : <Tag>工具鉴权</Tag>),
          },
          { title: '备注', dataIndex: 'note' },
          {
            title: '被谁使用',
            dataIndex: 'usedBy',
            render: (used: string[]) => (used.length ? used.map((name) => <Tag key={name}>{name}</Tag>) : <Typography.Text type="secondary">暂无</Typography.Text>),
          },
          { title: '更新时间', dataIndex: 'updatedAt', render: (value: string) => shortTime(value) },
          ...(canManage
            ? [
                {
                  title: '操作',
                  key: 'actions',
                  render: (_: unknown, secret: Secret) => (
                    <div className="secrets-actions">
                      <Button size="small" icon={<EditOutlined />} onClick={() => open(secret)} aria-label={`修改密钥 ${secret.name}`}>
                        修改
                      </Button>
                      <Button size="small" danger icon={<DeleteOutlined />} disabled={secret.purpose === 'provider'} title={secret.purpose === 'provider' ? '随模型服务商一起删除' : undefined} onClick={() => remove(secret)} aria-label={`删除密钥 ${secret.name}`} />
                    </div>
                  ),
                },
              ]
            : []),
        ]}
      />
      <Modal
        open={editing !== null}
        title={editing === 'new' ? '新增密钥' : '修改密钥'}
        okText="保存"
        cancelText="取消"
        confirmLoading={busy}
        onOk={() => void submit()}
        onCancel={() => setEditing(null)}
        mask={{ closable: false }}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true, whitespace: true, message: '请填写名称' }, { max: 40, message: '不要超过 40 个字' }]}>
            <Input placeholder="例如：订单系统令牌" disabled={editing !== 'new'} />
          </Form.Item>
          <Form.Item
            name="value"
            label={editing === 'new' ? '密钥的值' : '新的值（不改就留空）'}
            rules={editing === 'new' ? [{ required: true, message: '请填写密钥的值' }] : []}
          >
            <Input.Password autoComplete="off" placeholder="保存后不会再显示" />
          </Form.Item>
          <Form.Item name="note" label="备注">
            <Input placeholder="这个密钥是干什么用的" maxLength={100} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
