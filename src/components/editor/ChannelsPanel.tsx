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
          title="这个应用可能停下来等访客填写、选择或确认。访客会拿到一张只能续答自己那次运行的「续答凭证」，30 分钟没动静就失效。会修改数据的工具在匿名访问时默认关闭。"
        />
      ) : null}
      {!online ? (
        <Alert showIcon type="warning" className="page-alert" title="应用现在是下线状态。可以先建好链接和密钥，发布上线后它们才会生效。" />
      ) : null}
      <ShareLinksCard appId={app.id} usable canWrite={pausable} />
      <ApiKeysCard appId={app.id} usable canWrite={pausable} />
    </div>
  );
}
