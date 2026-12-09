import { Suspense, useEffect, useMemo, useState } from 'react';
import {
  AppstoreOutlined,
  BarChartOutlined,
  LineChartOutlined,
  HomeOutlined,
  KeyOutlined,
  LogoutOutlined,
  TeamOutlined,
  BookOutlined,
  CommentOutlined,
  CustomerServiceOutlined,
  DatabaseOutlined,
  DashboardOutlined,
  DeleteOutlined,
  MenuOutlined,
  SettingOutlined,
  ToolOutlined,
} from '@ant-design/icons';
import {
  App,
  Badge,
  Button,
  Drawer,
  Dropdown,
  Grid,
  Layout,
  Menu,
  Modal,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';
import type { MenuProps } from 'antd';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ApiError, api } from '../api';
import { roleLabels } from '../domain';
import ChangePasswordModal from './ChangePasswordModal';
import NotificationBell from './NotificationBell';
import type { HandoffSummary } from '../handoffDomain';
import { useAppState } from '../state/AppState';

const { Header, Content, Sider } = Layout;

export default function AppShell() {
  const { data, logout, resetWorkspace, backendOnline } = useAppState();
  const { message: messageApi } = App.useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.lg;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const isStaff = Boolean(data.user?.handoffStaff);
  // 人工客服的导航角标：有多少单在等人接。
  const [pendingHandoffs, setPendingHandoffs] = useState(0);
  useEffect(() => {
    if (!isStaff) {
      return undefined;
    }
    const load = () => void api<HandoffSummary>('/handoffs/summary').then((value) => setPendingHandoffs(value.pending)).catch(() => undefined);
    load();
    const timer = window.setInterval(load, 15_000);
    const onPending = (event: Event) => setPendingHandoffs(Number((event as CustomEvent<number>).detail) || 0);
    window.addEventListener('handoff-pending', onPending);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('handoff-pending', onPending);
    };
  }, [isStaff]);

  const items = useMemo<MenuProps['items']>(() => {
    if (!data.role) {
      return [];
    }
    const workbench = {
      key: '/workbench',
      icon: <HomeOutlined />,
      label: <Link to="/workbench">工作台</Link>,
    };
    const chat = {
      key: '/chat',
      icon: <CommentOutlined />,
      label: <Link to="/chat">在线对话</Link>,
    };
    const apps = {
      key: '/apps',
      icon: <AppstoreOutlined />,
      label: <Link to="/apps">应用</Link>,
    };
    const overview = {
      key: '/overview',
      icon: <DashboardOutlined />,
      label: <Link to="/overview">系统概览</Link>,
    };
    const insights = {
      key: '/insights',
      icon: <LineChartOutlined />,
      label: <Link to="/insights">运营看板</Link>,
    };
    const tools = {
      key: '/tools',
      icon: <ToolOutlined />,
      label: <Link to="/tools">工具</Link>,
    };
    const knowledge = {
      key: '/knowledge-bases',
      icon: <BookOutlined />,
      label: <Link to="/knowledge-bases">知识库</Link>,
    };
    const administration = [
      {
        key: '/models',
        icon: <SettingOutlined />,
        label: <Link to="/models">模型与 OCR</Link>,
      },
      {
        key: '/logs',
        icon: <BarChartOutlined />,
        label: <Link to="/logs">运行日志</Link>,
      },
      {
        key: '/settings',
        icon: <TeamOutlined />,
        label: <Link to="/settings">成员与权限</Link>,
      },
    ];
    const handoffDesk = {
      key: '/handoffs',
      icon: <CustomerServiceOutlined />,
      label: (
        <Link to="/handoffs">
          人工接管 <Badge count={pendingHandoffs} size="small" offset={[6, -2]} />
        </Link>
      ),
    };
    // 每种角色只看得到自己用得上的入口；被标成「人工客服」的人（任何角色）多一个「人工接管」。
    const staffEntry = isStaff ? [handoffDesk] : [];
    switch (data.role) {
      case 'user':
        return [workbench, ...staffEntry, chat, apps];
      case 'developer':
        return [workbench, apps, ...staffEntry, insights, tools, chat];
      case 'manager':
        return [overview, insights, knowledge, workbench, ...staffEntry, apps, chat];
      default:
        return [overview, insights, knowledge, workbench, apps, handoffDesk, tools, chat, ...administration];
    }
  }, [data.role, isStaff, pendingHandoffs]);

  const selectedKey =
    items
      ?.map((item) => String(item?.key))
      .sort((a, b) => b.length - a.length)
      .find((key) => location.pathname.startsWith(key)) ?? '';

  const menu = (
    <Menu
      mode="inline"
      items={items}
      selectedKeys={[selectedKey]}
      onClick={() => setMobileMenuOpen(false)}
      className="primary-navigation"
    />
  );

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleReset = () => {
    Modal.confirm({
      title: '清除原型数据',
      content: '此操作会删除本机保存的知识库、文件、模型和对话记录。密钥也会一并清除。',
      okText: '确认清除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await resetWorkspace();
          navigate('/', { replace: true });
        } catch (error) {
          messageApi.error(error instanceof ApiError ? error.message : '清除失败');
        }
      },
    });
  };

  const initial = (data.user?.name || '我').slice(0, 1);
  const accountMenu = {
    items: [
      {
        key: 'info',
        disabled: true,
        label: `${data.user?.account ?? ''} · ${data.user?.deptName || '未分配部门'}`,
      },
      { type: 'divider' as const },
      { key: 'password', icon: <KeyOutlined />, label: '修改密码', onClick: () => setChangingPassword(true) },
      // 清除数据很危险，只有平台管理员才看得到这个入口
      ...(data.role === 'admin'
        ? [{ key: 'reset', icon: <DeleteOutlined />, label: '清除原型数据', danger: true, onClick: handleReset }]
        : []),
      { type: 'divider' as const },
      { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', onClick: () => void handleLogout() },
    ],
  };
  const accountButton = (where: 'sider' | 'header') => (
    <Dropdown
      trigger={['click']}
      menu={accountMenu}
      placement={where === 'sider' ? 'topLeft' : 'bottomRight'}
      getPopupContainer={() => document.body}
    >
      <button type="button" className={where === 'sider' ? 'user-chip user-chip-sider' : 'user-chip'} aria-label="账号菜单">
        {where === 'sider' ? <span className="user-avatar" aria-hidden="true">{initial}</span> : null}
        <span className="user-chip-text">
          <strong>{data.user?.name}</strong>
          <small>{data.role ? roleLabels[data.role] : ''}</small>
        </span>
        {where === 'header' ? <span className="user-avatar" aria-hidden="true">{initial}</span> : null}
      </button>
    </Dropdown>
  );

  return (
    <Layout className="app-layout">
      {isMobile ? (
        <Drawer
          title="功能导航"
          placement="left"
          size={280}
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
        >
          {menu}
        </Drawer>
      ) : (
        <Sider width={232} className="app-sider">
          <Link to="/" className="brand" aria-label="知识库中台首页">
            <span className="brand-mark">
              <DatabaseOutlined />
            </span>
            <span>
              <strong>知识中台</strong>
              <small>Knowledge Hub</small>
            </span>
          </Link>
          <div className="sider-scroll">{menu}</div>
          <div className="sider-note">
            <Tag color="geekblue">本机演示</Tag>
            <Typography.Text type="secondary">
              数据保存在这台电脑，密钥不会留在浏览器
            </Typography.Text>
          </div>
          {/* 头像在左下角，铃铛紧挨在旁边。未读数只属于当前登录的人。 */}
          <div className="sider-account">
            {accountButton('sider')}
            <NotificationBell placement="topLeft" />
          </div>
        </Sider>
      )}
      <Layout>
        <Header className="app-header">
          <Space size={12}>
            {isMobile ? (
              <Button
                type="text"
                icon={<MenuOutlined />}
                aria-label="打开导航"
                onClick={() => setMobileMenuOpen(true)}
              />
            ) : null}
            {isMobile ? (
              <Typography.Text strong>知识中台</Typography.Text>
            ) : (
              <Tag color={backendOnline ? 'success' : 'warning'}>
                {backendOnline ? '本机服务已连接' : '本机服务未连接'}
              </Tag>
            )}
          </Space>
          {isMobile ? (
            <Space size={10}>
              <NotificationBell placement="bottomRight" />
              {accountButton('header')}
            </Space>
          ) : null}
        </Header>
        <Content className="app-content">
          <Suspense
            fallback={
              <div className="route-loading" role="status" aria-live="polite">
                <Spin size="large" />
                <Typography.Text type="secondary">正在加载页面</Typography.Text>
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </Content>
      </Layout>
      {changingPassword ? <ChangePasswordModal onClose={() => setChangingPassword(false)} /> : null}
    </Layout>
  );
}
