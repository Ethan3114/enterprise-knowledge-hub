import { useState } from 'react';
import { App, Form, Modal } from 'antd';
import { ApiError, api } from '../api';
import PasswordFields from './PasswordFields';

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
        <PasswordFields />
      </Form>
    </Modal>
  );
}
