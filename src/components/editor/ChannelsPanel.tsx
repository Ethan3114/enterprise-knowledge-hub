import { Alert } from 'antd';
import type { AppDetail } from '../../appDomain';
import ApiKeysCard from './ApiKeysCard';
import ShareLinksCard from './ShareLinksCard';

/** 「发布渠道」标签：把应用开放给应用之外的人和程序用（分享链接、对外 API）。 */
export default function ChannelsPanel({ app }: { app: AppDetail }) {
  const pausable = app.type === 'agent' || app.type === 'chatflow';
  const online = app.status === 'published';
  return (
    <div className="channels-panel">
      {pausable ? (
        <Alert
          showIcon
          type="info"
          className="page-alert"
          title="这个应用可能停下来等访客填写、选择或确认。填到一半关掉，用同一个链接回来可以接着填；等太久没填，这一步会取消。访客改数据默认不允许。"
        />
      ) : null}
      {!online ? (
        <Alert showIcon type="warning" className="page-alert" title="应用现在是下线状态。可以先建好链接和密钥，发布上线后它们才会生效。" />
      ) : null}
      <ShareLinksCard appId={app.id} usable />
      <ApiKeysCard appId={app.id} usable pausable={pausable} />
    </div>
  );
}
