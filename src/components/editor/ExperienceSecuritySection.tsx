import { Card, Input, Radio, Select, Switch, Typography } from 'antd';
import type { ReactNode } from 'react';
import type { AppDraft } from '../../appDomain';

interface SectionProps {
  draft: AppDraft;
  onChange: (next: AppDraft) => void;
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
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

/** 「对话体验」卡片：开场白、推荐问题、输出格式。 */
export function ExperienceSection({ draft, onChange, isAgent = false }: SectionProps & { isAgent?: boolean }) {
  const experience = draft.experience;
  const patch = (changes: Partial<typeof experience>) => onChange({ ...draft, experience: { ...experience, ...changes } });
  return (
    <Card title="对话体验" className="editor-card">
      <Row label="开场白" hint="使用者打开应用时看到的第一句话">
        <Input.TextArea
          value={experience.opening}
          maxLength={500}
          autoSize={{ minRows: 2, maxRows: 5 }}
          aria-label="开场白"
          onChange={(event) => patch({ opening: event.target.value })}
        />
      </Row>
      <Row label="推荐问题" hint="最多 6 个，输入后回车；只在没有表单的应用里显示">
        <Select
          mode="tags"
          value={experience.suggestions}
          open={false}
          maxCount={6}
          tokenSeparators={['，']}
          aria-label="推荐问题"
          onChange={(suggestions) => patch({ suggestions })}
        />
      </Row>
      {isAgent ? (
        <>
          <Row label="允许上传文件" hint="使用者可以在对话里附上文件（如订单截图、合同），AI 会读取其中的文字">
            <Switch checked={experience.allowUpload} aria-label="允许上传文件" onChange={(allowUpload) => patch({ allowUpload })} />
          </Row>
          {draft.agent.handoff ? (
            <Row label="转人工时的提示语" hint="转接成功后，使用者看到的话">
              <Input
                value={experience.handoffMessage}
                maxLength={100}
                aria-label="转人工提示语"
                onChange={(event) => patch({ handoffMessage: event.target.value })}
              />
            </Row>
          ) : null}
        </>
      ) : null}
      <Row label="输出格式">
        <Radio.Group
          value={experience.outputFormat}
          onChange={(event) => patch({ outputFormat: event.target.value })}
          options={[
            { value: 'markdown', label: 'Markdown' },
            { value: 'plain', label: '纯文本' },
            { value: 'json', label: 'JSON' },
          ]}
          optionType="button"
        />
      </Row>
    </Card>
  );
}

/** 「安全」卡片：回答必须带引用、哪些话题不回答。 */
export function SecuritySection({ draft, onChange }: SectionProps) {
  const security = draft.security;
  const patch = (changes: Partial<typeof security>) => onChange({ ...draft, security: { ...security, ...changes } });
  return (
    <Card title="安全" className="editor-card">
      <Row label="回答必须有引用" hint="开启后，AI 被要求只引用给定资料">
        <Switch checked={security.requireCitation} onChange={(requireCitation) => patch({ requireCitation })} aria-label="回答必须有引用" />
      </Row>
      <Row label="禁止回答的话题" hint="问题里出现这些词，会直接拒绝；输入后回车">
        <Select
          mode="tags"
          value={security.forbiddenTopics}
          open={false}
          tokenSeparators={['，']}
          aria-label="禁止回答的话题"
          onChange={(forbiddenTopics) => patch({ forbiddenTopics })}
        />
      </Row>
      <Row label="敏感词" hint="提问里出现会直接拒绝；回答里出现会被打成 ***；输入后回车">
        <Select
          mode="tags"
          value={security.sensitiveWords}
          open={false}
          tokenSeparators={['，']}
          aria-label="敏感词"
          onChange={(sensitiveWords) => patch({ sensitiveWords })}
        />
      </Row>
    </Card>
  );
}
