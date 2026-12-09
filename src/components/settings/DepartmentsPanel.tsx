import { useState } from 'react';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Form, Input, Modal, Select, Table } from 'antd';
import { ApiError, api } from '../../api';
import type { Department } from '../../enterprise';
import { departmentPath, departmentSelectOptions, departmentsInTreeOrder, descendantIds } from './departmentTree';

interface Props {
  departments: Department[];
  onChanged: () => Promise<void>;
}

/** 部门管理：新建、改名、调整上级、删除（有成员的部门不能删）。 */
export default function DepartmentsPanel({ departments, onChanged }: Props) {
  const { message: messageApi, modal } = App.useApp();
  const [editing, setEditing] = useState<Department | 'new' | null>(null);
  const [busy, setBusy] = useState(false);
  const [form] = Form.useForm<{ name: string; parentId?: string }>();

  const open = (target: Department | 'new') => {
    setEditing(target);
    form.setFieldsValue(target === 'new' ? { name: '', parentId: undefined } : { name: target.name, parentId: target.parentId ?? undefined });
  };

  const submit = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setBusy(true);
    try {
      const body = JSON.stringify({ name: values.name, parentId: values.parentId ?? null });
      if (editing === 'new') {
        await api('/departments', { method: 'POST', body });
      } else if (editing) {
        await api(`/departments/${editing.id}`, { method: 'PATCH', body });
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

  const remove = (department: Department) => {
    modal.confirm({
      title: `删除部门「${department.name}」`,
      content: '部门里还有成员或下级部门时不能删除。',
      okText: '确认删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await api(`/departments/${department.id}`, { method: 'DELETE' });
          messageApi.success('已删除');
          await onChanged();
        } catch (error) {
          messageApi.error(error instanceof ApiError ? error.message : '删除失败');
        }
      },
    });
  };

  const nameOf = (id: string | null) => departments.find((item) => item.id === id)?.name ?? '—';
  const rows = departmentsInTreeOrder(departments);
  const parentExclude =
    editing && editing !== 'new' ? new Set([editing.id, ...descendantIds(editing.id, departments)]) : new Set<string>();

  return (
    <>
      <div className="log-filters">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => open('new')}>
          新建部门
        </Button>
      </div>
      <Table<Department>
        rowKey="id"
        size="middle"
        pagination={false}
        dataSource={rows}
        locale={{ emptyText: '还没有部门，先建一个吧' }}
        columns={[
          {
            title: '部门',
            render: (_, row) => (
              <span className="dept-tree-name" style={{ paddingLeft: (departmentPath(row, departments).length - 1) * 18 }}>
                {row.name}
              </span>
            ),
          },
          { title: '上级部门', render: (_, row) => nameOf(row.parentId) },
          { title: '成员数', dataIndex: 'memberCount', width: 100 },
          {
            title: '操作',
            width: 120,
            render: (_, row) => (
              <div className="member-actions">
                <Button type="text" icon={<EditOutlined />} aria-label={`编辑${row.name}`} onClick={() => open(row)} />
                <Button type="text" danger icon={<DeleteOutlined />} aria-label={`删除${row.name}`} onClick={() => remove(row)} />
              </div>
            ),
          },
        ]}
      />
      <Modal
        open={editing !== null}
        title={editing === 'new' ? '新建部门' : '编辑部门'}
        okText="保存"
        cancelText="取消"
        confirmLoading={busy}
        onOk={() => void submit()}
        onCancel={() => setEditing(null)}
        mask={{ closable: false }}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="部门名称" rules={[{ required: true, message: '请填写部门名称' }, { max: 40, message: '不要超过 40 个字' }]}>
            <Input placeholder="例如：客服中心" maxLength={40} />
          </Form.Item>
          <Form.Item name="parentId" label="上级部门" extra="选了上级后，开放给上级部门的内容，下级部门也能用。">
            <Select
              allowClear
              placeholder="没有上级（顶层部门）"
              options={departmentSelectOptions(departments, parentExclude)}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
