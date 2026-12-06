import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { ApiError, UNAUTHORIZED_EVENT, api } from '../api';
import {
  emptyHubData,
  emptyVision,
  type CurrentUser,
  type HubData,
  type KnowledgeBase,
  type KnowledgeBaseSettings,
  type KnowledgeBaseType,
  type ModelConfig,
  type ModelCapability,
  type ProviderKind,
  type VisionConfig,
} from '../domain';

interface CreateKnowledgeBaseInput {
  name: string;
  description: string;
  type?: KnowledgeBaseType;
}

/** 模型的附加信息（都可以不填） */
export interface ModelMetaInput {
  contextWindow?: number | null;
  tags?: string[];
  dims?: number | null;
  supportsTools?: boolean;
}

interface CreateProviderInput {
  kind: ProviderKind;
  name: string;
  baseUrl: string;
  apiKey: string;
}

interface CreateModelInput extends ModelMetaInput {
  providerId: string;
  displayName: string;
  modelId: string;
  capability: ModelCapability;
  supportsVision: boolean;
}

interface AppStateContextValue {
  data: HubData;
  ready: boolean;
  backendOnline: boolean;
  /** 账号密码登录；成功后浏览器自动保存登录状态。失败会抛出带中文提示的错误。 */
  login: (account: string, password: string) => Promise<CurrentUser>;
  logout: () => Promise<void>;
  /** 刚刚主动退出：路由守卫据此不记「原来想去的页面」 */
  justLoggedOut: boolean;
  refresh: () => Promise<void>;
  createKnowledgeBase: (input: CreateKnowledgeBaseInput) => Promise<string>;
  updateKnowledgeBase: (
    id: string,
    input: { name: string; description: string; settings: KnowledgeBaseSettings; type?: KnowledgeBaseType; color?: string },
  ) => Promise<void>;
  deleteKnowledgeBase: (id: string) => Promise<void>;
  uploadDocuments: (knowledgeBaseId: string, files: File[]) => Promise<void>;
  removeDocument: (knowledgeBaseId: string, documentId: string) => Promise<void>;
  buildKnowledgeBase: (knowledgeBaseId: string, rebuild: boolean) => Promise<void>;
  createProvider: (input: CreateProviderInput) => Promise<void>;
  deleteProvider: (id: string) => Promise<void>;
  testProvider: (id: string) => Promise<string>;
  createModel: (input: CreateModelInput) => Promise<void>;
  deleteModel: (id: string) => Promise<void>;
  updateModel: (id: string, input: ModelMetaInput & { displayName?: string }) => Promise<void>;
  setDefaultModel: (id: string) => Promise<void>;
  testModel: (id: string) => Promise<string>;
  saveVision: (modelConfigId: string | null) => Promise<void>;
  resetWorkspace: () => Promise<void>;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: PropsWithChildren) {
  const [data, setData] = useState<HubData>(emptyHubData);
  const [ready, setReady] = useState(false);
  const [backendOnline, setBackendOnline] = useState(false);
  const [justLoggedOut, setJustLoggedOut] = useState(false);

  /** 读取「我是谁」和各类基础数据；没登录就清空，页面会回到登录页。 */
  const refresh = useCallback(async () => {
    let user: CurrentUser | null = null;
    try {
      user = (await api<{ user: CurrentUser | null }>('/auth/session')).user;
    } catch {
      user = null;
    }
    if (!user) {
      setData({ ...emptyHubData });
      setBackendOnline(false);
      setReady(true);
      return;
    }
    // 还在用初始密码时，后端只放行改密码；这里不去拉其他数据，等改完密码再刷新。
    if (user.mustChangePassword) {
      setData({ ...emptyHubData, role: user.role, user });
      setBackendOnline(true);
      setReady(true);
      return;
    }
    try {
      const [health, knowledgeBases, providers, models, vision] = await Promise.all([
        api<{ status: string }>('/health'),
        api<HubData['knowledgeBases']>('/knowledge-bases'),
        api<HubData['providers']>('/providers'),
        api<HubData['models']>('/models'),
        api<VisionConfig>('/vision'),
      ]);
      setBackendOnline(health.status === 'ok');
      setData({ role: user.role, user, knowledgeBases, providers, models, vision });
    } catch {
      setBackendOnline(false);
      setData((current) => ({ ...current, role: user.role, user }));
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    window.localStorage.removeItem('enterprise-knowledge-hub-prototype-v1');
    window.sessionStorage.removeItem('enterprise-knowledge-hub-role');
    void refresh();
  }, [refresh]);

  /** 登录过期或被管理员停用时，任何请求的 401 都会走到这里：清掉本地数据，路由守卫自动送去登录页。 */
  useEffect(() => {
    const onUnauthorized = () => setData({ ...emptyHubData });
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const value = useMemo<AppStateContextValue>(
    () => ({
      data,
      ready,
      backendOnline,
      justLoggedOut,
      login: async (account, password) => {
        const result = await api<{ user: CurrentUser }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ account, password }),
        });
        setJustLoggedOut(false);
        await refresh();
        return result.user;
      },
      logout: async () => {
        await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
        setJustLoggedOut(true);
        setData({ ...emptyHubData });
      },
      refresh,
      createKnowledgeBase: async (input) => {
        const created = await api<KnowledgeBase>('/knowledge-bases', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        await refresh();
        return created.id;
      },
      updateKnowledgeBase: async (id, input) => {
        await api(`/knowledge-bases/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        });
        await refresh();
      },
      deleteKnowledgeBase: async (id) => {
        await api(`/knowledge-bases/${id}`, { method: 'DELETE' });
        await refresh();
      },
      uploadDocuments: async (knowledgeBaseId, files) => {
        const form = new FormData();
        files.forEach((file) => form.append('files', file));
        await api(`/knowledge-bases/${knowledgeBaseId}/documents`, {
          method: 'POST',
          body: form,
        });
        await refresh();
      },
      removeDocument: async (knowledgeBaseId, documentId) => {
        await api(`/knowledge-bases/${knowledgeBaseId}/documents/${documentId}`, { method: 'DELETE' });
        await refresh();
      },
      buildKnowledgeBase: async (knowledgeBaseId, rebuild) => {
        await api(`/knowledge-bases/${knowledgeBaseId}/build`, {
          method: 'POST',
          body: JSON.stringify({ rebuild }),
        });
        await refresh();
      },
      createProvider: async (input) => {
        await api('/providers', { method: 'POST', body: JSON.stringify(input) });
        await refresh();
      },
      deleteProvider: async (id) => {
        await api(`/providers/${id}`, { method: 'DELETE' });
        await refresh();
      },
      testProvider: async (id) => {
        try {
          const result = await api<{ message: string; connectionStatus: string }>(`/providers/${id}/test`, {
            method: 'POST',
          });
          if (result.connectionStatus === 'failed') {
            throw new ApiError(result.message, 400);
          }
          return result.message;
        } finally {
          await refresh();
        }
      },
      createModel: async (input) => {
        await api('/models', { method: 'POST', body: JSON.stringify(input) });
        await refresh();
      },
      deleteModel: async (id) => {
        await api(`/models/${id}`, { method: 'DELETE' });
        await refresh();
      },
      updateModel: async (id, input) => {
        await api<ModelConfig>(`/models/${id}`, { method: 'PATCH', body: JSON.stringify(input) });
        await refresh();
      },
      setDefaultModel: async (id) => {
        await api<ModelConfig>(`/models/${id}/default`, { method: 'POST' });
        await refresh();
      },
      testModel: async (id) => {
        const result = await api<{ message: string }>(`/models/${id}/test`, { method: 'POST' });
        return result.message;
      },
      saveVision: async (modelConfigId) => {
        await api('/vision', { method: 'PUT', body: JSON.stringify({ modelConfigId }) });
        await refresh();
      },
      resetWorkspace: async () => {
        await api('/workspace?confirm=true', { method: 'DELETE' });
        // 管理员自己的登录保留，只清空业务数据。
        setData((current) => ({ ...emptyHubData, role: current.role, user: current.user, vision: emptyVision }));
        setBackendOnline(true);
      },
    }),
    [backendOnline, data, justLoggedOut, ready, refresh],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const value = useContext(AppStateContext);
  if (!value) {
    throw new Error('useAppState 必须在 AppStateProvider 内使用');
  }
  return value;
}
