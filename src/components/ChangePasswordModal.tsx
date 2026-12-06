import { useState } from 'react';
import { App, Form, Input, Modal } from 'antd';
import { ApiError, api } from '../api';

/** 修改自己的密码：要先输对原密码；改完后其他地方的登录会被踢下线，当前页面不受影响。 */
export default function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const { message: messageApi } = App.useApp();
  const [form] = Form.useForm<{ oldPassword: string; newPassword: string; again: string }>();
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setBusy(true);
    try {
      await api('/me/password', {
        method: 'POST',
        body: JSON.stringify({ oldPassword: values.oldPassword, newPassword: values.newPassword }),
      });
      messageApi.success('密码已修改');
      onClose();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '修改失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title="修改密码"
      okText="确认修改"
      cancelText="取消"
      confirmLoading={busy}
      onOk={() => void submit()}
      onCancel={onClose}
      mask={{ closable: false }}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item name="oldPassword" label="原密码" rules={[{ required: true, message: '请输入原密码' }]}>
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Form.Item
          name="newPassword"
          label="新密码"
          extra="至少 8 位。"
          rules={[
            { required: true, message: '请输入新密码' },
            { min: 8, message: '至少 8 位' },
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="again"
          label="再输一次新密码"
          dependencies={['newPassword']}
          rules={[
            { required: true, message: '请再输一次' },
            ({ getFieldValue }) => ({
              validator: (_, value) =>
                !value || getFieldValue('newPassword') === value ? Promise.resolve() : Promise.reject(new Error('两次输入不一致')),
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
