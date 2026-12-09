import { useState } from 'react';
import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Checkbox, Form, Input, Modal, Select, Switch, Table, Tag } from 'antd';
import { ApiError, api } from '../../api';
import { roleLabels, roleSchema, type Role } from '../../domain';
import type { Department, Member } from '../../enterprise';
import { shortTime } from '../../appDomain';

interface Props {
  members: Member[];
  departments: Department[];
  onChanged: () => Promise<void>;
}

interface FormValues {
  account: string;
  name: string;
  password?: string;
  role: Role;
  deptId?: string;
  mustChangePassword?: boolean;
  handoffStaff?: boolean;
}

const roleOptions = roleSchema.options.map((role) => ({ value: role, label: roleLabels[role] }));

/** 成员管理：新建账号、改姓名/角色/部门、重置密码、停用或启用。 */
export default function MembersPanel({ members, departments, onChanged }: Props) {
  const { message: messageApi } = App.useApp();
  const [editing, setEditing] = useState<Member | 'new' | null>(null);
  const [busy, setBusy] = useState(false);
  const [form] = Form.useForm<FormValues>();

  const open = (target: Member | 'new') => {
    setEditing(target);
    form.resetFields();
    form.setFieldsValue(
      target === 'new'
        ? { role: 'user', mustChangePassword: true, handoffStaff: false }
        : { account: target.account, name: target.name, role: target.role, deptId: target.deptId ?? undefined, password: undefined, handoffStaff: Boolean(target.handoffStaff) },
    );
  };

  const submit = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setBusy(true);
    try {
      if (editing === 'new') {
        await api('/users', {
          method: 'POST',
          body: JSON.stringify({ account: values.account, name: values.name, password: values.password, role: values.role, deptId: values.deptId ?? null, mustChangePassword: Boolean(values.mustChangePassword), handoffStaff: Boolean(values.handoffStaff) }),
        });
      } else if (editing) {
        await api(`/users/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: values.name,
            role: values.role,
            deptId: values.deptId ?? null,
            handoffStaff: Boolean(values.handoffStaff),
            ...(values.password ? { password: values.password, mustChangePassword: Boolean(values.mustChangePassword) } : {}),
          }),
        });
      }
      messageApi.success('已保存');
      setEditing(null);
      await onChanged();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (member: Member, enabled: boolean) => {
    try {
      await api(`/users/${member.id}`, { method: 'PATCH', body: JSON.stringify({ status: enabled ? 'active' : 'disabled' }) });
      await onChanged();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '操作失败');
    }
  };

  return (
    <>
      <div className="log-filters">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => open('new')}>
          新建成员
        </Button>
      </div>
      <Table<Member>
        rowKey="id"
        size="middle"
        pagination={{ pageSize: 10, hideOnSinglePage: true }}
        dataSource={members}
        columns={[
          { title: '姓名', dataIndex: 'name' },
          { title: '账号', dataIndex: 'account' },
          { title: '部门', render: (_, row) => row.deptName || '—' },
          { title: '角色', render: (_, row) => <Tag color={row.role === 'admin' ? 'purple' : row.role === 'developer' ? 'orange' : row.role === 'manager' ? 'blue' : 'green'}>{roleLabels[row.role]}</Tag> },
          { title: '接人工单', width: 100, render: (_, row) => (row.handoffStaff ? <Tag color="green">是</Tag> : row.role === 'admin' ? <Tag>管理员自带</Tag> : '—') },
          { title: '最近活跃', render: (_, row) => shortTime(row.lastActiveAt) || '从未登录' },
          {
            title: '启用',
            width: 90,
            render: (_, row) => (
              <Switch size="small" checked={row.status === 'active'} aria-label={`${row.name}启用状态`} onChange={(checked) => void toggle(row, checked)} />
            ),
          },
          {
            title: '操作',
            width: 80,
            render: (_, row) => <Button type="text" icon={<EditOutlined />} aria-label={`编辑${row.name}`} onClick={() => open(row)} />,
          },
        ]}
      />
      <Modal
        open={editing !== null}
        title={editing === 'new' ? '新建成员' : '编辑成员'}
        okText="保存"
        cancelText="取消"
        confirmLoading={busy}
        onOk={() => void submit()}
        onCancel={() => setEditing(null)}
        mask={{ closable: false }}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" autoComplete="off">
          <Form.Item name="account" label="登录账号" rules={[{ required: true, message: '请填写账号' }, { max: 40, message: '不要超过 40 个字符' }]}>
            <Input disabled={editing !== 'new'} placeholder="例如 zhangsan" />
          </Form.Item>
          <Form.Item name="name" label="姓名" rules={[{ required: true, message: '请填写姓名' }, { max: 40, message: '不要超过 40 个字' }]}>
            <Input placeholder="例如 张三" />
          </Form.Item>
          <Form.Item
            name="password"
            label={editing === 'new' ? '初始密码' : '重置密码（不改就留空）'}
            extra="至少 8 位。重置后，这个人需要重新登录。"
            rules={editing === 'new' ? [{ required: true, message: '请设置初始密码' }, { min: 8, message: '至少 8 位' }] : [{ min: 8, message: '至少 8 位' }]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="mustChangePassword"
            valuePropName="checked"
            extra="勾选后，这个人用这个密码登录时必须先自己设置新密码，管理员就不会知道他的密码。"
          >
            <Checkbox>首次登录需改密码</Checkbox>
          </Form.Item>
          <div className="member-role-row">
            <Form.Item className="member-role-field" name="role" label="角色" rules={[{ required: true }]}>
              <Select options={roleOptions} />
            </Form.Item>
            <Form.Item
              className="member-handoff-field"
              name="handoffStaff"
              valuePropName="checked"
              extra="勾上后可以从看板进入待处理台。管理员不用勾，本来就能处理。"
            >
              <Checkbox>可以接人工单</Checkbox>
            </Form.Item>
          </div>
          <Form.Item name="deptId" label="所在部门">
            <Select allowClear placeholder="未分配" options={departments.map((item) => ({ value: item.id, label: item.name }))} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
