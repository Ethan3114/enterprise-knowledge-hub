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
export function ExperienceSection({ draft, onChange }: SectionProps) {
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
    </Card>
  );
}
