import { useState } from 'react';
import { DatabaseOutlined, LockOutlined, UserOutlined } from '@ant-design/icons';
import { Alert, Button, Form, Input, Tag, Typography } from 'antd';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api';
import { homePathFor } from '../routing';
import { useAppState } from '../state/AppState';

/** 登录页：输入账号和密码。已经登录的人打开它会直接跳到自己的首页。 */
export default function LoginPage() {
  const { data, login, ready } = useAppState();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const from = (location.state as { from?: string } | null)?.from;

  if (ready && data.user) {
    return <Navigate to={from ?? homePathFor(data.user.role)} replace />;
  }

  const submit = async (values: { account: string; password: string }) => {
    setBusy(true);
    setError(null);
    try {
      const user = await login(values.account, values.password);
      navigate(from ?? homePathFor(user.role), { replace: true });
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : '登录失败，请稍后再试');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <span className="role-brand-mark">
          <DatabaseOutlined />
        </span>
        <Typography.Title level={2} id="login-title">企业知识库中台</Typography.Title>
        <Typography.Text type="secondary">登录后进入你的工作台</Typography.Text>

        <Form layout="vertical" size="large" onFinish={(values) => void submit(values)} className="login-form" requiredMark={false}>
          <Form.Item name="account" label="账号" rules={[{ required: true, message: '请输入账号' }]}>
            <Input prefix={<UserOutlined />} placeholder="例如 admin" autoComplete="username" autoFocus />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true, message: '请输入密码' }]}>
            <Input.Password prefix={<LockOutlined />} placeholder="请输入密码" autoComplete="current-password" />
          </Form.Item>
          {error ? <Alert showIcon type="error" title={error} className="login-error" /> : null}
          <Button type="primary" htmlType="submit" block loading={busy}>
            登录
          </Button>
        </Form>

        <div className="login-hint">
          <Tag color="geekblue">本机演示</Tag>
          <span>
            默认管理员账号 <strong>admin</strong>，初始密码 <strong>admin123</strong>。登录后请先在右上角改密码。
          </span>
        </div>
      </section>
    </main>
  );
}
