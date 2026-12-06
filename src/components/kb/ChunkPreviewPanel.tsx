import { useEffect, useState } from 'react';
import { Alert, Empty, Skeleton, Space, Statistic, Tag, Typography } from 'antd';
import { ApiError, api } from '../../api';
import type { ChunkConfig } from '../../domain';

interface PreviewItem {
  index: number;
  location: string;
  titlePath: string;
  content: string;
  context: string;
  tokenCount: number;
}

interface PreviewResult {
  items: PreviewItem[];
  total: number;
  shown: number;
  stats: { count: number; avgTokens: number; minTokens: number; maxTokens: number };
  approximate: boolean;
  note: string;
}

interface Props {
  knowledgeBaseId: string;
  documentId: string;
  /** 这个文件改过的几项；null 表示沿用知识库默认 */
  override: ChunkConfig | null;
}

/** 分块预览：设置一变就（稍等半秒）按新设置试切一次，只看效果，不会写入知识库。 */
export default function ChunkPreviewPanel({ knowledgeBaseId, documentId, override }: Props) {
  const [result, setResult] = useState<PreviewResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const overrideKey = JSON.stringify(override);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const timer = window.setTimeout(() => {
      void api<PreviewResult>(`/knowledge-bases/${knowledgeBaseId}/documents/${documentId}/chunk-preview`, {
        method: 'POST',
        body: JSON.stringify({ chunkConfig: override, limit: 30 }),
      })
        .then((value) => {
          if (active) {
            setResult(value);
            setError('');
          }
        })
        .catch((reason: unknown) => {
          if (active) {
            setResult(null);
            setError(reason instanceof ApiError ? reason.message : '预览失败');
          }
        })
        .finally(() => {
          if (active) {
            setLoading(false);
          }
        });
    }, 500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
    // overrideKey 代表 override 的内容，内容没变就不重新请求
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [knowledgeBaseId, documentId, overrideKey]);

  if (error) {
    return <Alert showIcon type="warning" title="暂时无法预览" description={error} />;
  }
  if (!result) {
    return loading ? <Skeleton active paragraph={{ rows: 6 }} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />;
  }
  return (
    <Space orientation="vertical" size={12} className="full-width" data-testid="chunk-preview">
      <div className="preview-stats">
        <Statistic title="切出片段" value={result.stats.count} suffix="个" />
        <Statistic title="平均长度" value={result.stats.avgTokens} suffix="Token" />
        <Statistic title="最短 / 最长" value={`${result.stats.minTokens} / ${result.stats.maxTokens}`} />
      </div>
      {result.approximate ? <Alert showIcon type="info" title={result.note} /> : null}
      <div className={loading ? 'preview-list is-loading' : 'preview-list'}>
        {result.items.map((item) => (
          <div key={item.index} className="preview-chunk">
            <Space size={6} wrap>
              <Tag color="purple">#{item.index}</Tag>
              <Tag>{item.location}</Tag>
              {item.titlePath ? <Tag color="blue">{item.titlePath}</Tag> : null}
              <Typography.Text type="secondary" className="small-text">{item.tokenCount} Token</Typography.Text>
            </Space>
            <Typography.Paragraph className="preview-chunk-text" ellipsis={{ rows: 4, expandable: 'collapsible' }}>
              {item.content}
            </Typography.Paragraph>
          </div>
        ))}
      </div>
      {result.total > result.shown ? (
        <Typography.Text type="secondary" className="small-text">
          只展示前 {result.shown} 个，共 {result.total} 个。
        </Typography.Text>
      ) : null}
    </Space>
  );
}
