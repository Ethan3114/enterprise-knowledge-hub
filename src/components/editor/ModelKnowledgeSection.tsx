import { Card, InputNumber, Radio, Select, Slider, Switch, Typography } from 'antd';
import type { AppDraft } from '../../appDomain';
import type { KnowledgeBase, ModelConfig } from '../../domain';

interface SectionProps {
  draft: AppDraft;
  onChange: (next: AppDraft) => void;
}

/** 一行「名称 + 控件」，让参数表单整齐一些 */
function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="editor-row">
      <div className="editor-row-label">
        <Typography.Text strong>{label}</Typography.Text>
        {hint ? <Typography.Text type="secondary" className="small-text">{hint}</Typography.Text> : null}
      </div>
      <div className="editor-row-control">{children}</div>
    </div>
  );
}

/** 「模型」卡片：选对话模型，调创造性和回复长度。 */
export function ModelSection({ draft, onChange, models }: SectionProps & { models: ModelConfig[] }) {
  const llm = models.filter((model) => model.capability === 'llm');
  return (
    <Card title="模型" className="editor-card">
      <Row label="对话模型" hint="不选的话，用全站默认对话模型；使用时也可以再改">
        <Select
          allowClear
          value={draft.model.modelConfigId ?? undefined}
          placeholder="用默认对话模型"
          aria-label="对话模型"
          options={llm.map((model) => ({
            value: model.id,
            label: model.isDefault ? `${model.displayName}（默认对话）` : model.displayName,
          }))}
          onChange={(value) => onChange({ ...draft, model: { ...draft.model, modelConfigId: value ?? null } })}
        />
      </Row>
      <Row label="创造性" hint="越低越严谨，越高越发散">
        <Slider
          min={0}
          max={1}
          step={0.1}
          value={draft.model.temperature}
          onChange={(temperature) => onChange({ ...draft, model: { ...draft.model, temperature } })}
        />
      </Row>
      <Row label="回复长度上限" hint="留空 = 不限制">
        <InputNumber
          min={256}
          max={8000}
          step={256}
          value={draft.model.maxTokens}
          placeholder="不限制"
          aria-label="回复长度上限"
          onChange={(value) => onChange({ ...draft, model: { ...draft.model, maxTokens: value } })}
        />
      </Row>
    </Card>
  );
}

/** 「知识库与检索」卡片：绑定知识库；可以沿用知识库自己的检索设置，也可以为这个应用单独调。 */
export function KnowledgeSection({
  draft,
  onChange,
  knowledgeBases,
  allowHandoff = false,
}: SectionProps & { knowledgeBases: KnowledgeBase[]; allowHandoff?: boolean }) {
  const retrieval = draft.retrieval;
  const patch = (changes: Partial<typeof retrieval>) => onChange({ ...draft, retrieval: { ...retrieval, ...changes } });
  return (
    <Card title="知识库与检索" className="editor-card">
      <Row label="绑定知识库" hint="最多 10 个；没有解析完成的知识库不能选">
        <Select
          mode="multiple"
          value={draft.knowledgeBaseIds}
          placeholder="选择知识库"
          aria-label="绑定知识库"
          maxTagCount="responsive"
          options={knowledgeBases.map((knowledgeBase) => ({
            value: knowledgeBase.id,
            label: knowledgeBase.name,
            disabled: !draft.knowledgeBaseIds.includes(knowledgeBase.id) && !knowledgeBase.documents.some((item) => item.status === 'ready'),
          }))}
          onChange={(knowledgeBaseIds) => onChange({ ...draft, knowledgeBaseIds })}
        />
      </Row>
      <Row label="沿用知识库的检索设置" hint="关闭后，可以为这个应用单独调检索参数">
        <Switch checked={retrieval.useKnowledgeBaseSettings} onChange={(checked) => patch({ useKnowledgeBaseSettings: checked })} aria-label="沿用知识库的检索设置" />
      </Row>
      {!retrieval.useKnowledgeBaseSettings ? (
        <>
          <Row label="检索方式">
            <Radio.Group
              value={retrieval.mode}
              onChange={(event) => patch({ mode: event.target.value })}
              options={[
                { value: 'hybrid', label: '混合' },
                { value: 'semantic', label: '语义' },
                { value: 'keyword', label: '关键词' },
              ]}
              optionType="button"
            />
          </Row>
          <Row label="返回片段数" hint="最多取几段资料">
            <InputNumber min={1} max={100} value={retrieval.topK} onChange={(value) => patch({ topK: value ?? 20 })} aria-label="返回片段数" />
          </Row>
          <Row label="相关度阈值" hint="低于它的片段被丢掉">
            <Slider min={0} max={1} step={0.05} value={retrieval.threshold} onChange={(value) => patch({ threshold: value })} />
          </Row>
          <Row label="资料长度上限" hint="单位：约多少字">
            <InputNumber min={256} max={100000} step={500} value={retrieval.maxContextTokens} onChange={(value) => patch({ maxContextTokens: value ?? 6000 })} />
          </Row>
          <Row label="结果重排" hint="让更相关的排在前面">
            <Switch checked={retrieval.rerank} onChange={(checked) => patch({ rerank: checked })} aria-label="结果重排" />
          </Row>
          <Row label="问题改写" hint="先让 AI 把问题改得更好搜">
            <Switch checked={retrieval.queryOptimization} onChange={(checked) => patch({ queryOptimization: checked })} aria-label="问题改写" />
          </Row>
        </>
      ) : null}
      <Row label="没找到资料时" hint="知识库里搜不到相关内容">
        <Radio.Group
          value={retrieval.noHitPolicy}
          onChange={(event) => patch({ noHitPolicy: event.target.value })}
          options={[
            { value: 'refuse', label: '直接回复没找到' },
            { value: 'free', label: '让 AI 自己回答' },
            ...(allowHandoff ? [{ value: 'handoff', label: '转人工' }] : []),
          ]}
          optionType="button"
        />
      </Row>
    </Card>
  );
}
