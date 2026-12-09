import type { ChatMessage } from './domain';
import type { GuestDraft } from './components/PendingCard';

/** 等太久没填时，页面上给访客看的那一句。 */
export const GUEST_STEP_EXPIRED = '这一步等太久，已经取消。请重新提问。';

export interface ShareCredential {
  runId: string;
  token: string;
}

/** 记在这台浏览器里的一次访客会话。服务器只存凭证的哈希，回来接着填只能靠这里。 */
export interface ShareResumeState {
  messages: ChatMessage[];
  credential: ShareCredential | null;
  expiresAt: string | null;
  draft: GuestDraft;
}

function storageKey(shareToken: string) {
  return `ekh-share-resume:${shareToken}`;
}

function empty(): ShareResumeState {
  return { messages: [], credential: null, expiresAt: null, draft: {} };
}

/** 读出这个链接上次停住的对话。坏数据当成没有。 */
export function loadShareResume(shareToken: string): ShareResumeState {
  if (!shareToken) {
    return empty();
  }
  try {
    const raw = localStorage.getItem(storageKey(shareToken));
    if (!raw) {
      return empty();
    }
    const parsed = JSON.parse(raw) as Partial<ShareResumeState>;
    if (!Array.isArray(parsed.messages)) {
      return empty();
    }
    const credential = parsed.credential;
    const held = credential && credential.runId && credential.token ? { runId: credential.runId, token: credential.token } : null;
    return {
      messages: parsed.messages,
      credential: held,
      expiresAt: typeof parsed.expiresAt === 'string' ? parsed.expiresAt : null,
      draft: parsed.draft && typeof parsed.draft === 'object' ? parsed.draft : {},
    };
  } catch {
    return empty();
  }
}

export function saveShareResume(shareToken: string, state: ShareResumeState) {
  if (!shareToken) {
    return;
  }
  if (!state.messages.length && !state.credential) {
    localStorage.removeItem(storageKey(shareToken));
    return;
  }
  localStorage.setItem(storageKey(shareToken), JSON.stringify(state));
}

/** 把还停着的卡片收掉，换成一句「请重新提问」。已经写过的回答留着。 */
export function cancelWaiting(messages: ChatMessage[], notice: string): ChatMessage[] {
  return messages.map((item) => {
    if (item.status !== 'waiting' || !item.pending) {
      return item;
    }
    const content = item.content.includes(notice) ? item.content : item.content ? `${item.content}\n\n${notice}` : notice;
    return { ...item, status: 'failed', pending: null, content };
  });
}

/** 凭证过了期：清掉凭证，页面直接告诉访客重新问。还没到期就原样返回。 */
export function expireShareResume(state: ShareResumeState, now = Date.now()): ShareResumeState {
  if (!state.expiresAt || !state.credential) {
    return state;
  }
  const deadline = Date.parse(state.expiresAt);
  if (Number.isNaN(deadline) || deadline > now) {
    return state;
  }
  if (!state.messages.some((item) => item.status === 'waiting' && item.pending)) {
    return { ...state, credential: null, expiresAt: null };
  }
  return {
    messages: cancelWaiting(state.messages, GUEST_STEP_EXPIRED),
    credential: null,
    expiresAt: null,
    draft: {},
  };
}
