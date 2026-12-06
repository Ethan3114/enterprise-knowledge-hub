import { Alert } from 'antd';
import type { AppDetail } from '../../appDomain';
import ApiKeysCard from './ApiKeysCard';
import ShareLinksCard from './ShareLinksCard';

/** 「发布渠道」标签：把应用开放给应用之外的人和程序用（分享链接、对外 API）。 */
export default function ChannelsPanel({ app }: { app: AppDetail }) {
  const isAgent = app.type === 'agent';
  const online = app.status === 'published';
  const usable = !isAgent;
  return (
    <div className="channels-panel">
      {isAgent ? (
        <Alert showIcon type="info" className="page-alert" title="Agent 应用会调用工具、可能改动业务数据，暂时只能在工作台里使用，还不能做成分享链接或对外 API。" />
      ) : !online ? (
        <Alert showIcon type="warning" className="page-alert" title="应用现在是下线状态。可以先建好链接和密钥，发布上线后它们才会生效。" />
      ) : null}
      <ShareLinksCard appId={app.id} usable={usable} />
      <ApiKeysCard appId={app.id} usable={usable} />
    </div>
  );
}
