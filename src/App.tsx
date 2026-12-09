import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Spin } from 'antd';
import AppShell from './components/AppShell';
import type { Role } from './domain';
import { homePathFor, pageRoles } from './routing';
import { useAppState } from './state/AppState';
import ForcePasswordPage from './pages/ForcePasswordPage';
import LoginPage from './pages/LoginPage';
import NoAccessPage from './pages/NoAccessPage';
import NotFoundPage from './pages/NotFoundPage';

const AppEditorPage = lazy(() => import('./pages/AppEditorPage'));
const AppRunPage = lazy(() => import('./pages/AppRunPage'));
const AppsPage = lazy(() => import('./pages/AppsPage'));
const ChatPage = lazy(() => import('./pages/ChatPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const HandoffPage = lazy(() => import('./pages/HandoffPage'));
const InsightsPage = lazy(() => import('./pages/InsightsPage'));
const SharePage = lazy(() => import('./pages/SharePage'));
const KnowledgeBaseDetailPage = lazy(() => import('./pages/KnowledgeBaseDetailPage'));
const KnowledgeBasesPage = lazy(() => import('./pages/KnowledgeBasesPage'));
const LogsPage = lazy(() => import('./pages/LogsPage'));
const SiteQueriesPage = lazy(() => import('./pages/SiteQueriesPage'));
const ModelSettingsPage = lazy(() => import('./pages/ModelSettingsPage'));
const ToolsPage = lazy(() => import('./pages/ToolsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const WorkbenchPage = lazy(() => import('./pages/WorkbenchPage'));

/** 没登录就送去登录页，并记住原来想去的地方，登录后回到那里。 */
function RequireLogin() {
  const { data, ready, justLoggedOut } = useAppState();
  const location = useLocation();
  if (!ready) {
    return (
      <div className="route-loading" role="status" aria-live="polite">
        <Spin size="large" />
      </div>
    );
  }
  if (data.user?.mustChangePassword) {
    return <ForcePasswordPage />;
  }
  return data.user ? <Outlet /> : <Navigate to="/login" replace state={justLoggedOut ? null : { from: location.pathname }} />;
}

function RoleGuard({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { data } = useAppState();
  return data.role && roles.includes(data.role) ? children : <NoAccessPage />;
}

/** 待处理台：只有勾了「可以接人工单」的人和管理员能进。 */
function StaffGuard({ children }: { children: ReactNode }) {
  const { data } = useAppState();
  return data.user?.handoffStaff ? children : <NoAccessPage />;
}

function HomeRedirect() {
  const { data } = useAppState();
  return <Navigate to={data.role ? homePathFor(data.role) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/s/:token"
        element={
          <Suspense fallback={<div className="route-loading" role="status"><Spin size="large" /></div>}>
            <SharePage />
          </Suspense>
        }
      />
      <Route element={<RequireLogin />}>
        <Route element={<AppShell />}>
          <Route index element={<HomeRedirect />} />
          <Route
            path="overview"
            element={
              <RoleGuard roles={pageRoles.overview}>
                <DashboardPage />
              </RoleGuard>
            }
          />
          <Route
            path="insights"
            element={
              <RoleGuard roles={pageRoles.insights}>
                <InsightsPage />
              </RoleGuard>
            }
          />
          {/* 全站每一次提问：只有管理员。日期和知识库只筛这张表。 */}
          <Route
            path="insights/queries"
            element={
              <RoleGuard roles={['admin']}>
                <SiteQueriesPage />
              </RoleGuard>
            }
          />
          {/* 待处理台挂在看板下面，左侧不单独加菜单。旧地址仍能打开。 */}
          <Route
            path="insights/handoffs"
            element={
              <StaffGuard>
                <HandoffPage />
              </StaffGuard>
            }
          />
          <Route path="handoffs" element={<Navigate to="/insights/handoffs" replace />} />
          <Route path="workbench" element={<WorkbenchPage />} />
          <Route path="chat" element={<ChatPage />} />
          <Route path="apps" element={<AppsPage />} />
          <Route path="apps/:appId" element={<AppRunPage />} />
          <Route
            path="apps/:appId/edit"
            element={
              <RoleGuard roles={pageRoles.appEditor}>
                <AppEditorPage />
              </RoleGuard>
            }
          />
          <Route
            path="tools"
            element={
              <RoleGuard roles={pageRoles.tools}>
                <ToolsPage />
              </RoleGuard>
            }
          />
          <Route
            path="knowledge-bases"
            element={
              <RoleGuard roles={pageRoles.knowledgeBases}>
                <KnowledgeBasesPage />
              </RoleGuard>
            }
          />
          <Route
            path="knowledge-bases/:knowledgeBaseId"
            element={
              <RoleGuard roles={pageRoles.knowledgeBases}>
                <KnowledgeBaseDetailPage />
              </RoleGuard>
            }
          />
          <Route
            path="models"
            element={
              <RoleGuard roles={pageRoles.models}>
                <ModelSettingsPage />
              </RoleGuard>
            }
          />
          <Route
            path="logs"
            element={
              <RoleGuard roles={pageRoles.logs}>
                <LogsPage />
              </RoleGuard>
            }
          />
          <Route
            path="settings"
            element={
              <RoleGuard roles={pageRoles.settings}>
                <SettingsPage />
              </RoleGuard>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
