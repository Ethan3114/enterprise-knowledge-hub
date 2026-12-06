import { useState } from 'react';
import { Alert, Button, Form, Typography } from 'antd';
import { SafetyCertificateOutlined } from '@ant-design/icons';
import { ApiError, api } from '../api';
import PasswordFields from '../components/PasswordFields';
import { useAppState } from '../state/AppState';

/**
 * 首次用初始密码登录后的「必须改密码」页：改完之前，其他页面和接口都不放行。
 * 没有菜单、没有关闭按钮，只能改密码或者退出登录。
 */
export default function ForcePasswordPage() {
  const { data, logout, refresh } = useAppState();
  const [form] = Form.useForm<{ oldPassword: string; newPassword: string; again: string }>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (values: { oldPassword: string; newPassword: string }) => {
    setBusy(true);
    setError(null);
    try {
      await api('/me/password', {
        method: 'POST',
        body: JSON.stringify({ oldPassword: values.oldPassword, newPassword: values.newPassword }),
      });
      await refresh();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : '修改失败，请稍后再试');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="force-title">
        <span className="role-brand-mark">
          <SafetyCertificateOutlined />
        </span>
        <Typography.Title level={2} id="force-title">请先设置新密码</Typography.Title>
        <Typography.Text type="secondary">
          {data.user?.name ?? '你'}，你现在用的是初始密码，不够安全。改好之后才能继续使用。
        </Typography.Text>
        <Form
          form={form}
          layout="vertical"
          size="large"
          requiredMark={false}
          className="login-form"
          onFinish={(values) => void submit(values)}
        >
          <PasswordFields />
          {error ? <Alert showIcon type="error" title={error} className="login-error" /> : null}
          <Button type="primary" htmlType="submit" block loading={busy}>
            设置新密码并进入
          </Button>
          <Button type="link" block onClick={() => void logout()}>
            先退出登录
          </Button>
        </Form>
      </section>
    </main>
  );
}
