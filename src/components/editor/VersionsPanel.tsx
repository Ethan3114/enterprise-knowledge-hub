import { useCallback, useEffect, useState } from 'react';
import { RollbackOutlined } from '@ant-design/icons';
import { Alert, App, Button, Empty, Modal, Segmented, Tag, Typography } from 'antd';
import { ApiError, api } from '../../api';
import { shortTime, type AppDetail } from '../../appDomain';
import type { AppVersion, VersionDiff } from '../../enterprise';

interface Props {
  app: AppDetail;
  /** 发布/回滚/下线后，把最新的应用信息交回编排页 */
  onAppChanged: (app: AppDetail) => void;
  /** 每次发布后 +1，让列表重新读取 */
  refreshKey: number;
  /** 点「查看评测」：切到评测标签并打开这次评测的报告 */
  onViewEval: (runId: string) => void;
}

type Against = 'previous' | 'live' | 'draft';

/** 「版本」标签：发布记录、对比两个版本改了什么、回滚到历史版本。 */
export default function VersionsPanel({ app, onAppChanged, refreshKey, onViewEval }: Props) {
  const { message: messageApi, modal } = App.useApp();
  const [versions, setVersions] = useState<AppVersion[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [comparing, setComparing] = useState<number | null>(null);
  const [against, setAgainst] = useState<Against>('previous');
  const [diff, setDiff] = useState<VersionDiff | null>(null);
  const [diffError, setDiffError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setVersions(await api<AppVersion[]>(`/apps/${app.id}/versions`));
    } finally {
      setLoaded(true);
    }
  }, [app.id]);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load, refreshKey, app.liveVersion]);

  useEffect(() => {
    if (comparing === null) {
      return;
    }
    setDiff(null);
    setDiffError(null);
    void api<VersionDiff>(`/apps/${app.id}/versions/${comparing}/diff?against=${against}`)
      .then(setDiff)
      .catch((error) => setDiffError(error instanceof ApiError ? error.message : '读取对比失败'));
  }, [app.id, comparing, against]);

  const rollback = (version: AppVersion) => {
    modal.confirm({
      title: `回滚到 v${version.versionNo}`,
      content: '线上版本会立刻切回这个版本，使用者马上用的就是它。你正在编辑的草稿不会被改动。',
      okText: '确认回滚',
      cancelText: '取消',
      onOk: async () => {
        try {
          const result = await api<{ app: AppDetail }>(`/apps/${app.id}/versions/${version.versionNo}/rollback`, { method: 'POST' });
          onAppChanged(result.app);
          await load();
          messageApi.success(`线上版本已切回 v${version.versionNo}`);
        } catch (error) {
          messageApi.error(error instanceof ApiError ? error.message : '回滚失败');
        }
      },
    });
  };

  if (!loaded) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="正在读取版本" />;
  }

  return (
    <>
      {app.status !== 'published' ? (
        <Alert showIcon type="warning" className="page-alert" title="应用现在是下线状态。重新「发布」后使用者才能用；回滚也需要先发布。" />
      ) : app.hasUnpublishedChanges ? (
        <Alert showIcon type="info" className="page-alert" title="草稿比线上版本新，点右上角「发布」生成新版本后才会生效。" />
      ) : null}
      {versions.length ? (
        <div className="version-list">
          {versions.map((version) => (
            <div key={version.id} className={version.isLive ? 'version-item version-item-live' : 'version-item'}>
              <div className="version-main">
                <span>
                  <strong>v{version.versionNo}</strong> {version.isLive ? <Tag color="success">线上版本</Tag> : null}
                </span>
                <span className="version-note">{version.note}</span>
                <span className="version-meta">
                  {version.publishedBy || '系统'} · {shortTime(version.createdAt)}
                  {version.evalSummary ? (
                    <Tag className="version-eval-tag" color={version.evalSummary.passed === version.evalSummary.total ? 'success' : 'warning'}>
                      评测 {version.evalSummary.passed}/{version.evalSummary.total}
                    </Tag>
                  ) : null}
                </span>
              </div>
              <div className="member-actions">
                {version.evalSummary ? <Button onClick={() => onViewEval(version.evalSummary!.runId)}>查看评测</Button> : null}
                <Button onClick={() => { setAgainst('previous'); setComparing(version.versionNo); }}>对比</Button>
                {!version.isLive && app.status === 'published' ? (
                  <Button icon={<RollbackOutlined />} onClick={() => rollback(version)}>
                    回滚到此版本
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有发布过。点右上角「发布」就会生成第一个版本 v1。" />
      )}

      <Modal
        open={comparing !== null}
        title={`v${comparing ?? ''} 改了什么`}
        footer={null}
        width={760}
        onCancel={() => setComparing(null)}
        destroyOnHidden
      >
        <Segmented<Against>
          value={against}
          onChange={setAgainst}
          options={[
            { value: 'previous', label: '对比上一个版本' },
            { value: 'live', label: '对比线上版本' },
            { value: 'draft', label: '对比当前草稿' },
          ]}
        />
        <div style={{ marginTop: 14 }}>
          {diffError ? <Alert showIcon type="error" title={diffError} /> : null}
          {diff ? (
            <>
              <Typography.Paragraph type="secondary">v{diff.versionNo} 相对「{diff.against}」的变化：</Typography.Paragraph>
              {diff.changes.length ? (
                <>
                  <div className="diff-row">
                    <strong>项目</strong>
                    <strong>{diff.against}</strong>
                    <strong>v{diff.versionNo}</strong>
                  </div>
                  {diff.changes.map((change) => (
                    <div key={change.path} className={change.kind ? `diff-row diff-${change.kind}` : 'diff-row'}>
                      <span>{change.label}</span>
                      <span className="diff-before">{change.before || '（空）'}</span>
                      <span className="diff-after">{change.after || '（空）'}</span>
                    </div>
                  ))}
                </>
              ) : (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="两边的配置完全一样" />
              )}
            </>
          ) : null}
        </div>
      </Modal>
    </>
  );
}
