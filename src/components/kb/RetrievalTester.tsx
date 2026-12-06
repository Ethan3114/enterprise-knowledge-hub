import { useState } from 'react';
import { FileSearchOutlined, UndoOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Col, Empty, Form, Input, InputNumber, Row, Select, Space, Switch, Tag, Typography } from 'antd';
import { ApiError, api } from '../../api';
import type { KnowledgeBaseSettings, RetrievalHit } from '../../domain';
import ChunkTags from '../ChunkTags';

interface RetrieveResult {
  items: RetrievalHit[];
  durationMs: number;
  params: {
    retrievalMode: string;
    retrievalCount: number;
    scoreThreshold: number;
    rerankEnabled: boolean;
    temporary: boolean;
  };
}

const modeLabels: Record<string, string> = { hybrid: '混合检索', semantic: '语义检索', keyword: '关键词检索' };

/** 检索测试：参数默认取知识库设置，可以临时改（只对这一次测试有效，不会保存）。 */
export default function RetrievalTester({
  knowledgeBaseId,
  settings,
  canSearch,
}: {
  knowledgeBaseId: string;
  settings: KnowledgeBaseSettings;
  canSearch: boolean;
}) {
  const { message: messageApi } = App.useApp();
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState(settings.retrievalMode);
  const [count, setCount] = useState(settings.retrievalCount);
  const [threshold, setThreshold] = useState(settings.scoreThreshold);
  const [rerank, setRerank] = useState(settings.rerankEnabled && Boolean(settings.rerankModelId));
  const [result, setResult] = useState<RetrieveResult | null>(null);
  const [searching, setSearching] = useState(false);
  const canRerank = Boolean(settings.rerankModelId);
  const changed =
    mode !== settings.retrievalMode ||
    count !== settings.retrievalCount ||
    threshold !== settings.scoreThreshold ||
    rerank !== (settings.rerankEnabled && canRerank);

  const reset = () => {
    setMode(settings.retrievalMode);
    setCount(settings.retrievalCount);
    setThreshold(settings.scoreThreshold);
    setRerank(settings.rerankEnabled && canRerank);
  };

  const runSearch = async () => {
    setSearching(true);
    try {
      const value = await api<RetrieveResult>(`/knowledge-bases/${knowledgeBaseId}/retrieve`, {
        method: 'POST',
        body: JSON.stringify({
          query,
          retrievalMode: mode,
          retrievalCount: count,
          scoreThreshold: threshold,
          rerankEnabled: rerank,
        }),
      });
      setResult(value);
      if (!value.items.length) {
        messageApi.info('没有找到足够相关的内容，可以试试调低「最低相关度」');
      }
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '检索失败');
    } finally {
      setSearching(false);
    }
  };

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} xl={9}>
        <Card title="检索设置" className="content-card" extra={changed ? <Tag color="orange">临时调整中</Tag> : null}>
          <Form layout="vertical">
            <Form.Item label="测试问题">
              <Input.TextArea
                rows={4}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="输入需要查找依据的问题"
                aria-label="测试问题"
              />
            </Form.Item>
            <Form.Item label="检索方式">
              <Select
                aria-label="检索方式"
                value={mode}
                onChange={setMode}
                options={Object.entries(modeLabels).map(([value, label]) => ({ value, label }))}
              />
            </Form.Item>
            <Form.Item label="候选数量">
              <InputNumber aria-label="候选数量" min={1} max={100} value={count} onChange={(value) => value !== null && setCount(value)} className="full-width" />
            </Form.Item>
            <Form.Item label="最低相关度" extra="语义得分低于它的片段会被去掉（关键词命中的不受影响）。">
              <InputNumber aria-label="最低相关度" min={0} max={1} step={0.05} value={threshold} onChange={(value) => value !== null && setThreshold(value)} className="full-width" />
            </Form.Item>
            <Form.Item label="结果重排" extra={canRerank ? undefined : '知识库设置里还没选 Rerank 模型，不能重排。'}>
              <Switch checked={rerank} disabled={!canRerank} onChange={setRerank} aria-label="结果重排测试开关" />
            </Form.Item>
            <Space.Compact block>
              <Button
                type="primary"
                icon={<FileSearchOutlined />}
                disabled={!canSearch || !query.trim()}
                loading={searching}
                onClick={() => void runSearch()}
                className="grow-button"
              >
                开始测试
              </Button>
              <Button icon={<UndoOutlined />} disabled={!changed} onClick={reset}>恢复知识库设置</Button>
            </Space.Compact>
            <Typography.Paragraph type="secondary" className="small-text tester-note">
              这里改的参数只对这一次测试有效，不会改动知识库设置。觉得合适了，再到「知识库设置」里保存。
            </Typography.Paragraph>
          </Form>
        </Card>
      </Col>
      <Col xs={24} xl={15}>
        <Card title="检索结果" className="content-card retrieval-results-card">
          {result ? (
            <Alert
              showIcon
              type="info"
              className="form-alert"
              title={`本次用了：${modeLabels[result.params.retrievalMode]} · 候选 ${result.params.retrievalCount} · 最低相关度 ${result.params.scoreThreshold}${result.params.rerankEnabled ? ' · 重排' : ''}，耗时 ${result.durationMs} 毫秒，命中 ${result.items.length} 条`}
            />
          ) : null}
          {result?.items.length ? (
            <Space orientation="vertical" size={12} className="full-width">
              {result.items.map((hit, index) => (
                <div key={`${hit.chunkId ?? hit.documentName}-${index}`} className="hit-card" data-testid="hit-card">
                  <Space size={[6, 6]} wrap>
                    <Tag color="purple">第 {index + 1} 名</Tag>
                    <Typography.Text strong>{hit.documentName}</Typography.Text>
                    <Tag>{hit.location}</Tag>
                    {hit.titlePath ? <Tag color="blue">{hit.titlePath}</Tag> : null}
                  </Space>
                  <div className="score-row">
                    <ScoreBadge label="语义得分" value={hit.semanticScore} hint={hit.semanticRank ? `语义第 ${hit.semanticRank} 名` : '语义没上榜'} />
                    <ScoreBadge label="关键词" value={hit.keywordRank ? `第 ${hit.keywordRank} 名` : null} hint="全文检索名次" />
                    <ScoreBadge label="融合分" value={hit.rrfScore ?? null} hint="两路名次合并后的分数" />
                    <ScoreBadge label="重排得分" value={hit.rerankScore} hint="重排模型打的分" />
                  </div>
                  <ChunkTags metadata={hit.metadata} />
                  <Typography.Paragraph className="hit-content">{hit.content}</Typography.Paragraph>
                </div>
              ))}
            </Space>
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <Space orientation="vertical" size={4}>
                  <Typography.Text strong>{canSearch ? '输入问题后开始测试' : '构建完成后可测试检索'}</Typography.Text>
                  <Typography.Text type="secondary">每条结果会显示语义、关键词、融合和重排各自的成绩。</Typography.Text>
                </Space>
              }
            />
          )}
        </Card>
      </Col>
    </Row>
  );
}

/** 一格成绩：没有这一路的成绩就显示「—」并变灰。 */
function ScoreBadge({ label, value, hint }: { label: string; value: number | string | null | undefined; hint: string }) {
  const empty = value === null || value === undefined;
  return (
    <div className={empty ? 'score-badge is-empty' : 'score-badge'} title={hint}>
      <span className="score-label">{label}</span>
      <span className="score-value">{empty ? '—' : value}</span>
    </div>
  );
}
